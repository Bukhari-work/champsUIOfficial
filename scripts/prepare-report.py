# /// script
# dependencies = ["pikepdf>=9", "pillow>=11.3"]
# ///
"""Prepare a large report PDF for the website.

    uv run scripts/prepare-report.py "Annual Report.pdf" annual-report-2026 [last page]

Writes a smaller PDF to public/publications/<name>.pdf and two pictures of every page to
src/assets/publications/<name>: large/001.avif and small/001.avif, and so on. Only the
photographs in the PDF are compressed: its text, links, page order and accessibility tags
stay as they are. Pages after the last page, when it is given, are left out of everything.
Needs poppler (`brew install poppler`) to draw the pages.
"""

import io
import shutil
import subprocess
import sys
import tempfile
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import pikepdf
from PIL import Image

PHOTO_QUALITY, PHOTO_EDGE = 80, 1600  # JPEG quality and longest side inside the PDF
# AVIF quality and width of the page pictures. The site only links to them, because
# making them during a build would take about a minute each time.
PAGE_SIZES = {"large": (60, 1800), "small": (55, 1000)}
WORKERS = 5


def shrink_photos(pdf):
    for item in pdf.objects:
        if not isinstance(item, pikepdf.Stream) or item.get("/Subtype") != "/Image":
            continue
        if item.get("/Filter") == "/DCTDecode" or item.get("/BitsPerComponent") != 8:
            continue
        space = item.get("/ColorSpace")
        rgb = space == "/DeviceRGB" or (
            isinstance(space, pikepdf.Array)
            and space[0] == "/ICCBased"
            and int(space[1].N) == 3
        )
        size = (int(item.Width), int(item.Height))
        pixels = item.read_bytes()
        # Transparency masks are grey, and must keep their exact values.
        if not rgb or len(pixels) != size[0] * size[1] * 3:
            continue
        photo = Image.frombytes("RGB", size, pixels)
        photo.thumbnail((PHOTO_EDGE, PHOTO_EDGE), Image.Resampling.LANCZOS)
        smaller = io.BytesIO()
        photo.save(smaller, "JPEG", quality=PHOTO_QUALITY, optimize=True, progressive=True)
        if smaller.tell() >= len(item.read_raw_bytes()):
            continue
        item.write(smaller.getvalue(), filter=pikepdf.Name.DCTDecode)
        item.Width, item.Height = photo.size


def keep_pages(pdf, last):
    """Drops the later pages, with the bookmarks and tags that would keep them in the file."""
    dropped = {page.objgen for page in list(pdf.pages)[last:]}
    parents = {int(page.StructParents) for page in list(pdf.pages)[last:] if "/StructParents" in page}

    def is_dropped(page):
        return isinstance(page, pikepdf.Dictionary) and page.objgen in dropped

    def bookmarks(parent):
        kept, item = [], parent.get("/First")
        while item is not None:
            following = item.get("/Next")
            place = item.get("/Dest")
            if place is None:
                place = item.get("/A", {}).get("/D")
            gone = isinstance(place, pikepdf.Array) and is_dropped(place[0])
            inside = bookmarks(item)
            if inside or not gone:
                kept.append(item)
            item = following
        for key in ("/First", "/Last"):
            if key in parent:
                del parent[key]
        if kept:
            parent.First, parent.Last = kept[0], kept[-1]
        for index, item in enumerate(kept):
            for key, near in (("/Prev", index - 1), ("/Next", index + 1)):
                if 0 <= near < len(kept):
                    item[key] = kept[near]
                elif key in item:
                    del item[key]
        shown = len(kept) + sum(max(int(item.get("/Count", 0)), 0) for item in kept)
        if "/Count" in parent:
            parent.Count = shown if int(parent.Count) >= 0 else -shown
        return kept

    removed = set()

    def tags(tag, page=None):
        """Whether anything is left of a tag once the dropped pages are gone."""
        if not isinstance(tag, pikepdf.Dictionary):
            return not is_dropped(page)
        page = tag.get("/Pg", page)
        if "/K" not in tag:
            kept = not is_dropped(page)
        else:
            kids = tag.K if isinstance(tag.K, pikepdf.Array) else [tag.K]
            left = [kid for kid in kids if tags(kid, page)]
            kept = bool(left) or (not len(kids) and not is_dropped(page))
            if len(left) < len(kids):
                tag.K = pikepdf.Array(left)
            if kept and is_dropped(tag.get("/Pg")):
                del tag["/Pg"]
        if not kept:
            removed.add(tag.objgen)
        return kept

    def tree(node, key, keep):
        """Filters the pairs of a PDF name or number tree."""
        if key in node:
            pairs = list(node[key])
            pairs = [(a, b) for a, b in zip(pairs[::2], pairs[1::2]) if keep(a, b)]
            node[key] = pikepdf.Array([part for pair in pairs for part in pair])
            if pairs and "/Limits" in node:
                node.Limits = pikepdf.Array([pairs[0][0], pairs[-1][0]])
        for kid in node.get("/Kids", []):
            tree(kid, key, keep)

    if "/Outlines" in pdf.Root:
        bookmarks(pdf.Root.Outlines)
    if "/StructTreeRoot" in pdf.Root:
        root = pdf.Root.StructTreeRoot
        tags(root)
        if "/ParentTree" in root:
            tree(root.ParentTree, "/Nums", lambda number, _: int(number) not in parents)
        if "/IDTree" in root:
            tree(root.IDTree, "/Names", lambda _, tag: tag.objgen not in removed)
    del pdf.pages[last:]


def prepare_pdf(source, target, last=None):
    with pikepdf.open(source) as pdf:
        if last:
            keep_pages(pdf, last)
        shrink_photos(pdf)
        pdf.save(target, linearize=True, compress_streams=True,
                 object_stream_mode=pikepdf.ObjectStreamMode.generate)
        return len(pdf.pages)


def draw_page(source, number, folder, pages):
    drawn = Path(folder) / str(number)
    subprocess.run(
        ["pdftoppm", "-f", str(number), "-l", str(number), "-singlefile", "-scale-to-x",
         str(PAGE_SIZES["large"][1]), "-scale-to-y", "-1", str(source), str(drawn)],
        check=True,
    )
    with Image.open(drawn.with_suffix(".ppm")) as page:
        for size, (quality, width) in PAGE_SIZES.items():
            height = round(page.height * width / page.width)
            page.resize((width, height), Image.Resampling.LANCZOS).save(
                pages / size / f"{number:03}.avif", quality=quality, speed=5, max_threads=2
            )
    drawn.with_suffix(".ppm").unlink()


def main():
    source, name = Path(sys.argv[1]), sys.argv[2]
    last = int(sys.argv[3]) if len(sys.argv) > 3 else None
    root = Path(__file__).resolve().parent.parent
    target = root / "public/publications" / f"{name}.pdf"
    pages = root / "src/assets/publications" / name
    target.parent.mkdir(parents=True, exist_ok=True)
    shutil.rmtree(pages, ignore_errors=True)
    for size in PAGE_SIZES:
        (pages / size).mkdir(parents=True)

    count = prepare_pdf(source, target, last)
    with tempfile.TemporaryDirectory() as folder, ThreadPoolExecutor(WORKERS) as pool:
        list(pool.map(lambda n: draw_page(source, n, folder, pages), range(1, count + 1)))

    total = sum(page.stat().st_size for page in pages.rglob("*.avif"))
    print(f"{target.relative_to(root)}: {target.stat().st_size / 1e6:.1f} MB")
    print(f"{pages.relative_to(root)}: {count} pages, {total / 1e6:.1f} MB")


if __name__ == "__main__":
    main()
