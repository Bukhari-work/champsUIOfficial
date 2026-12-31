# /// script
# dependencies = ["pikepdf>=9", "pillow>=11.3"]
# ///
"""Prepare a large report PDF for the website.

    uv run scripts/prepare-report.py "Annual Report.pdf" annual-report-2026

Writes a smaller PDF to public/publications/<name>.pdf and two pictures of every page to
src/assets/publications/<name>: large/001.avif and small/001.avif, and so on. Only the photographs in the PDF are
compressed: its text, links, page order and accessibility tags stay as they are.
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
    root = Path(__file__).resolve().parent.parent
    target = root / "public/publications" / f"{name}.pdf"
    pages = root / "src/assets/publications" / name
    target.parent.mkdir(parents=True, exist_ok=True)
    shutil.rmtree(pages, ignore_errors=True)
    for size in PAGE_SIZES:
        (pages / size).mkdir(parents=True)

    with pikepdf.open(source) as pdf:
        count = len(pdf.pages)
        shrink_photos(pdf)
        pdf.save(target, linearize=True, compress_streams=True,
                 object_stream_mode=pikepdf.ObjectStreamMode.generate)
    with tempfile.TemporaryDirectory() as folder, ThreadPoolExecutor(WORKERS) as pool:
        list(pool.map(lambda n: draw_page(source, n, folder, pages), range(1, count + 1)))

    total = sum(page.stat().st_size for page in pages.rglob("*.avif"))
    print(f"{target.relative_to(root)}: {target.stat().st_size / 1e6:.1f} MB")
    print(f"{pages.relative_to(root)}: {count} pages, {total / 1e6:.1f} MB")


main()
