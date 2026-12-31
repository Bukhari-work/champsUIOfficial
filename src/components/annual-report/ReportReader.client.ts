import { navigate } from "astro:transitions/client";

const ZOOMS = [1, 1.5, 2, 3];
const EASING = "cubic-bezier(0.45, 0.05, 0.35, 1)";
const pageInAddress = () =>
  Number(location.hash.match(/^#page-(\d+)$/)?.[1]) || undefined;

// Opens the report at the page in the address (#page-16), so a page can be shared and
// the Back button closes the book. The pictures are ordinary HTML, loaded when needed.
class ReportReader extends HTMLElement {
  private controller?: AbortController;
  private observer?: ResizeObserver;

  connectedCallback() {
    this.disconnectedCallback();
    this.controller = new AbortController();
    const { signal } = this.controller;
    const find = <T extends HTMLElement>(name: string) =>
      this.querySelector<T>(`[data-reader-${name}]`)!;
    const dialog = find<HTMLDialogElement>("dialog");
    const frame = find("frame");
    const stage = find("stage");
    const book = find("book");
    const range = find<HTMLInputElement>("range");
    const status = find("status");
    const placeName = find("place");
    const contents = find("contents");
    const contentsButton = find("toggle-contents");
    const fullscreen = find("fullscreen");
    const failed = find("failed");
    const pages = [...this.querySelectorAll<HTMLElement>("[data-reader-page]")];
    const links = [
      ...this.querySelectorAll<HTMLAnchorElement>("[data-reader-link]"),
    ];
    const places: [number, string][] = JSON.parse(this.dataset.places ?? "[]");
    const ratio = Number(this.dataset.ratio);
    const total = pages.length;
    const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");

    // An opening is what shows at once: the cover, then two facing pages, or one page.
    let facing = 1;
    let opening = 0;
    // The page that was asked for, which may be the right-hand one of the two.
    let wanted = 1;
    let zoom = 0;
    let openedHere = false;
    let turn:
      | {
          target: number;
          forward: boolean;
          leaving: HTMLElement;
          arriving: HTMLElement;
          at: number;
          animations: Animation[];
        }
      | undefined;

    const lastOpening = () =>
      facing === 2 ? Math.floor(total / 2) : total - 1;
    const openingOf = (page: number) =>
      facing === 2 ? Math.floor(page / 2) : page - 1;
    const pagesOf = (value: number) =>
      (facing === 2 ? [value * 2, value * 2 + 1] : [value + 1]).filter(
        (page) => page >= 1 && page <= total,
      );
    const element = (page: number) => pages[page - 1];
    const clamp = (value: number) =>
      Math.min(Math.max(value, 0), lastOpening());

    const load = (value: number) => {
      if (value < 0 || value > lastOpening()) return;
      // Enough for a sharp page on any screen, without the large picture on every phone.
      const density = Math.min(devicePixelRatio, 2) / devicePixelRatio;
      const pinch = visualViewport?.scale ?? 1;
      const width =
        parseFloat(book.style.getPropertyValue("--page-width")) || 600;
      for (const page of pagesOf(value)) {
        const image = element(page).querySelector("img")!;
        image.sizes = `${Math.round(width * density * pinch)}px`;
        image.loading = "eager";
      }
    };

    const label = (value: number) => {
      const shown = pagesOf(value);
      const from = shown[0];
      const to = shown.at(-1)!;
      status.textContent = (
        (from === to ? this.dataset.pageLabel : this.dataset.pagesLabel) ?? ""
      )
        .replace("{from}", String(from))
        .replace("{to}", String(to))
        .replace("{total}", String(total));
      const place = places.findLast(([page]) => page <= to);
      placeName.textContent = place?.[1] ?? dialog.getAttribute("aria-label");
      range.setAttribute(
        "aria-valuetext",
        `${status.textContent}, ${placeName.textContent}`,
      );
      for (const link of links)
        link.toggleAttribute(
          "aria-current",
          Number(link.dataset.readerLink) === place?.[0],
        );
    };

    // A closed book has one page, which sits in the middle.
    const centre = (value: number) => {
      const shown = pagesOf(value);
      const shift =
        facing === 1 || shown.length === 2 ? 0 : shown[0] === 1 ? -0.5 : 0.5;
      book.style.setProperty("--shift", String(shift));
    };

    const render = () => {
      const shown = pagesOf(opening);
      for (const [index, page] of pages.entries()) {
        page.hidden = !shown.includes(index + 1);
        page.removeAttribute("data-turning");
        if (facing === 2)
          page.dataset.side = (index + 1) % 2 ? "right" : "left";
        else delete page.dataset.side;
      }
      centre(opening);
      range.value = String(shown[0]);
      label(opening);
      for (const button of this.querySelectorAll<HTMLElement>(
        "[data-reader-turn]",
      )) {
        const edge = button.dataset.readerTurn === "1" ? lastOpening() : 0;
        button.setAttribute("aria-disabled", String(opening === edge));
      }
      failed.hidden = !shown.some(
        (page) => element(page).dataset.failed !== undefined,
      );
      load(opening);
      load(opening + 1);
      load(opening - 1);
      if (!shown.includes(wanted)) wanted = shown[0];
      if (dialog.open && pageInAddress() !== wanted)
        history.replaceState(history.state, "", `#page-${wanted}`);
    };

    const settle = (completed = true) => {
      if (!turn) return;
      const { target, leaving, arriving, animations } = turn;
      turn = undefined;
      for (const animation of animations) animation.cancel();
      for (const page of [leaving, arriving]) {
        page.style.transform = "";
        page.style.opacity = "";
      }
      if (completed) opening = target;
      render();
    };

    // A single page crosses the whole space, so it is out of sight before it is hidden.
    const travel = () => (stage.clientWidth + book.clientWidth) / 2 + 16;

    // How a page stands at a point of the turn, from 0 to 1. Facing pages are two sides of
    // one sheet: halfway, when it stands upright, the other side takes over.
    const pose = (arrives: boolean, at: number, half = at >= 0.5) => {
      const way = (turn!.forward ? 1 : -1) * (arrives ? 1 - at : -at);
      return facing === 2
        ? {
            transform: `perspective(2800px) rotateY(${180 * way}deg)`,
            opacity: arrives === half ? 1 : 0,
          }
        : { transform: `translateX(${travel() * way}px)`, opacity: 1 };
    };

    const lift = (target: number) => {
      settle();
      const forward = target > opening;
      const before = pagesOf(opening);
      const after = pagesOf(target);
      load(target);
      for (const page of [...before, ...after]) element(page).hidden = false;
      const leaving = element(forward ? before.at(-1)! : before[0]);
      const arriving = element(forward ? after[0] : after.at(-1)!);
      leaving.dataset.turning = arriving.dataset.turning = "";
      turn = { target, forward, leaving, arriving, at: 0, animations: [] };
      hold(0);
      return turn;
    };

    // Keeps the page under a finger.
    const hold = (at: number) => {
      if (!turn) return;
      turn.at = at;
      Object.assign(turn.leaving.style, pose(false, at));
      Object.assign(turn.arriving.style, pose(true, at));
    };

    // Lets go: the page turns the rest of the way, or falls back.
    const release = (completed = true) => {
      const current = turn;
      if (!current) return;
      const { at: from } = current;
      const to = completed ? 1 : 0;
      const middle = (0.5 - from) / (to - from);
      const full = facing === 2 ? 550 : 420;
      current.animations = [current.leaving, current.arriving].map(
        (page, index) => {
          const arrives = index === 1;
          return page.animate(
            [
              pose(arrives, from),
              ...(facing === 2 && middle > 0 && middle < 1
                ? [
                    { ...pose(arrives, 0.5, !completed), offset: middle },
                    { ...pose(arrives, 0.5, completed), offset: middle },
                  ]
                : []),
              pose(arrives, to),
            ],
            {
              duration: full * Math.max(Math.abs(to - from), 0.35),
              easing: from ? "cubic-bezier(0.2, 0.6, 0.35, 1)" : EASING,
              fill: "both",
            },
          );
        },
      );
      if (completed) centre(current.target);
      void current.animations[0].finished.then(
        () => turn === current && settle(completed),
        () => {},
      );
    };

    const go = (value: number, animated = true) => {
      const target = clamp(value);
      settle();
      if (target === opening) return;
      if (animated && !reducedMotion.matches && ZOOMS[zoom] === 1) {
        lift(target);
        release();
      } else {
        opening = target;
        render();
        stage.scrollTo({ top: 0 });
      }
    };

    // Fits the pages to the space, and keeps the reader's page when it changes.
    const measure = () => {
      const { clientWidth, clientHeight } = stage;
      if (!clientWidth || !clientHeight) return;
      settle();
      const page = wanted;
      const gap = clientWidth < 640 ? 8 : 24;
      const width = clientWidth - gap * 2;
      const height = clientHeight - (clientWidth < 640 ? 8 : 16);
      const tall = height * ratio;
      facing = width >= tall * 1.6 && width / 2 >= 300 && tall >= 260 ? 2 : 1;
      let fit = Math.min(tall, width / facing);
      // On a phone held sideways, a readable width matters more than a whole page.
      if (facing === 1 && fit < 320) fit = Math.min(width, 640);
      const scale = ZOOMS[zoom];
      const scrollable = fit / ratio > height + 1;
      const middle = [
        (stage.scrollLeft + clientWidth / 2) / stage.scrollWidth,
        (stage.scrollTop + clientHeight / 2) / stage.scrollHeight,
      ];
      stage.toggleAttribute("data-zoomed", scale > 1);
      stage.toggleAttribute("data-scrolls", scale > 1 || scrollable);
      book.style.setProperty("--facing", String(facing));
      book.style.setProperty("--page-width", `${Math.floor(fit * scale)}px`);
      book.style.setProperty(
        "--page-height",
        `${Math.floor((fit * scale) / ratio)}px`,
      );
      opening = clamp(openingOf(page));
      render();
      stage.scrollTo(
        middle[0] * stage.scrollWidth - clientWidth / 2,
        middle[1] * stage.scrollHeight - clientHeight / 2,
      );
      for (const button of this.querySelectorAll<HTMLElement>(
        "[data-reader-zoom]",
      )) {
        const edge = button.dataset.readerZoom === "1" ? ZOOMS.length - 1 : 0;
        button.setAttribute("aria-disabled", String(zoom === edge));
      }
    };
    const setZoom = (value: number) => {
      const next = Math.min(Math.max(value, 0), ZOOMS.length - 1);
      if (next === zoom) return;
      zoom = next;
      measure();
    };

    const showContents = (shown: boolean) => {
      contents.hidden = !shown;
      contentsButton.setAttribute("aria-expanded", String(shown));
      if (shown) contents.querySelector<HTMLElement>("[aria-current]")?.focus();
    };

    // The address decides whether the book is open, and at which page.
    const follow = () => {
      const page = pageInAddress();
      if (page) {
        if (!dialog.open) {
          zoom = 0;
          dialog.showModal();
          dialog.focus();
          measure();
        }
        settle();
        wanted = Math.min(page, total);
        opening = openingOf(wanted);
        render();
      } else if (dialog.open) {
        openedHere = false;
        dialog.close();
      }
    };

    document.addEventListener(
      "click",
      (event) => {
        const link =
          event.target instanceof Element &&
          event.target.closest<HTMLAnchorElement>("a[data-report-page]");
        if (
          !link ||
          event.button ||
          event.metaKey ||
          event.ctrlKey ||
          event.shiftKey ||
          event.altKey
        )
          return;
        event.preventDefault();
        openedHere = true;
        void navigate(
          `${location.pathname}${location.search}#page-${link.dataset.reportPage}`,
        );
      },
      { signal, capture: true },
    );
    window.addEventListener("popstate", follow, { signal });
    window.addEventListener("hashchange", follow, { signal });
    dialog.addEventListener(
      "close",
      () => {
        settle();
        showContents(false);
        if (document.fullscreenElement) void document.exitFullscreen();
        if (!pageInAddress()) return;
        if (openedHere) history.back();
        else
          history.replaceState(
            history.state,
            "",
            location.pathname + location.search,
          );
        openedHere = false;
      },
      { signal },
    );
    dialog.addEventListener(
      "cancel",
      (event) => {
        if (event.target !== dialog || contents.hidden) return;
        event.preventDefault();
        showContents(false);
        contentsButton.focus();
      },
      { signal },
    );
    document.addEventListener("astro:before-swap", () => dialog.close(), {
      signal,
    });

    find("close").addEventListener("click", () => dialog.close(), { signal });
    contentsButton.addEventListener(
      "click",
      () => showContents(contents.hidden),
      { signal },
    );
    contents.addEventListener(
      "click",
      (event) => {
        const link =
          event.target instanceof Element &&
          event.target.closest<HTMLAnchorElement>("[data-reader-link]");
        if (!link || event.metaKey || event.ctrlKey || event.shiftKey) return;
        event.preventDefault();
        showContents(false);
        dialog.focus();
        wanted = Number(link.dataset.readerLink);
        go(openingOf(wanted));
      },
      { signal },
    );
    for (const button of this.querySelectorAll<HTMLElement>(
      "[data-reader-turn]",
    ))
      button.addEventListener(
        "click",
        () => go((turn?.target ?? opening) + Number(button.dataset.readerTurn)),
        { signal },
      );
    for (const button of this.querySelectorAll<HTMLElement>(
      "[data-reader-zoom]",
    ))
      button.addEventListener(
        "click",
        () => setZoom(zoom + Number(button.dataset.readerZoom)),
        { signal },
      );
    // While the slider moves, only the label follows. The page opens when it stops.
    range.addEventListener(
      "input",
      () => label(openingOf(Number(range.value))),
      { signal },
    );
    range.addEventListener(
      "change",
      () => go(openingOf(Number(range.value)), false),
      { signal },
    );

    dialog.addEventListener(
      "keydown",
      (event) => {
        if (event.altKey || event.ctrlKey || event.metaKey) return;
        const now = turn?.target ?? opening;
        const target = {
          ArrowLeft: now - 1,
          PageUp: now - 1,
          ArrowRight: now + 1,
          PageDown: now + 1,
          Home: 0,
          End: lastOpening(),
        }[event.key];
        if (target !== undefined && contents.hidden) {
          event.preventDefault();
          go(target);
        } else if (event.key === "ArrowUp" || event.key === "ArrowDown") {
          if (!contents.hidden || !stage.hasAttribute("data-scrolls")) return;
          event.preventDefault();
          stage.scrollBy({ top: event.key === "ArrowUp" ? -120 : 120 });
        } else if (event.key === "+" || event.key === "=") setZoom(zoom + 1);
        else if (event.key === "-") setZoom(zoom - 1);
      },
      { signal },
    );

    // Drag to turn a page, or to move around an enlarged one. A tap at the side turns too.
    let drag:
      | {
          x: number;
          y: number;
          left: number;
          top: number;
          moved: boolean;
          time: number;
        }
      | undefined;
    const pinched = () => (visualViewport?.scale ?? 1) > 1.05;
    stage.addEventListener(
      "pointerdown",
      (event) => {
        if (!event.isPrimary || event.button) {
          if (turn) settle(false);
          drag = undefined;
          return;
        }
        if (!contents.hidden) return showContents(false);
        if (pinched()) return;
        settle();
        drag = {
          x: event.clientX,
          y: event.clientY,
          left: stage.scrollLeft,
          top: stage.scrollTop,
          moved: false,
          time: event.timeStamp,
        };
      },
      { signal },
    );
    stage.addEventListener(
      "pointermove",
      (event) => {
        if (!drag || !event.isPrimary) return;
        const x = event.clientX - drag.x;
        const y = event.clientY - drag.y;
        if (!drag.moved && Math.hypot(x, y) < 8) return;
        if (!drag.moved) stage.setPointerCapture(event.pointerId);
        drag.moved = true;
        if (ZOOMS[zoom] > 1) {
          if (event.pointerType === "mouse")
            stage.scrollTo(drag.left - x, drag.top - y);
          return;
        }
        const forward = x < 0;
        const target = clamp(opening + (forward ? 1 : -1));
        if (target === opening || reducedMotion.matches) return;
        if (turn && turn.forward !== forward) settle(false);
        if (!turn) lift(target);
        // One to one: the edge of the paper, or the whole page, stays with the finger.
        const part = Math.min(
          Math.abs(x) / (facing === 2 ? book.clientWidth : travel()),
          0.98,
        );
        hold(facing === 2 ? Math.acos(1 - 2 * part) / Math.PI : part);
      },
      { signal },
    );
    stage.addEventListener(
      "pointerup",
      (event) => {
        if (!drag || !event.isPrimary) return;
        const { x: start, moved, time } = drag;
        drag = undefined;
        const x = event.clientX - start;
        if (ZOOMS[zoom] > 1) return;
        if (moved) {
          const quick = event.timeStamp - time < 300 && Math.abs(x) > 30;
          const far = Math.abs(x) > book.clientWidth * 0.25;
          if (turn) release(quick || far);
          else if (reducedMotion.matches && (quick || far))
            go(opening + (x < 0 ? 1 : -1));
          return;
        }
        const { left, width } = stage.getBoundingClientRect();
        const place = (event.clientX - left) / width;
        if (place > 2 / 3) go(opening + 1);
        else if (place < 1 / 3) go(opening - 1);
      },
      { signal },
    );
    stage.addEventListener(
      "pointercancel",
      () => {
        drag = undefined;
        release(false);
      },
      { signal },
    );
    visualViewport?.addEventListener(
      "resize",
      () => {
        if (!dialog.open) return;
        stage.style.touchAction = pinched() ? "auto" : "";
        if (pinched()) load(opening);
      },
      { signal },
    );

    this.addEventListener(
      "error",
      (event) => {
        const page =
          event.target instanceof HTMLImageElement &&
          event.target.closest<HTMLElement>("[data-reader-page]");
        if (!page) return;
        page.dataset.failed = "";
        failed.hidden = page.hidden;
      },
      { signal, capture: true },
    );

    // The dialog itself may not go full screen, but the frame inside it may.
    if (document.fullscreenEnabled) {
      fullscreen.hidden = false;
      fullscreen.addEventListener(
        "click",
        () => {
          if (document.fullscreenElement) void document.exitFullscreen();
          else void frame.requestFullscreen().catch(() => {});
        },
        { signal },
      );
      document.addEventListener(
        "fullscreenchange",
        () =>
          fullscreen.setAttribute(
            "aria-pressed",
            String(document.fullscreenElement === frame),
          ),
        { signal },
      );
    }

    this.observer = new ResizeObserver(() => dialog.open && measure());
    this.observer.observe(stage);
    follow();
  }

  disconnectedCallback() {
    this.controller?.abort();
    this.observer?.disconnect();
  }
}

if (!customElements.get("report-reader"))
  customElements.define("report-reader", ReportReader);
