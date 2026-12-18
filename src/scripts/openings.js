import { gsap } from "gsap";
import { Chess } from "chess.js";
import { Session } from "./openings/session.js";
import { resolveMove } from "./openings/moves.js";
import { Board } from "./openings/board.js";
import { createIndex, createNamePanel } from "./openings/panels.js";
import { createTreeView } from "./openings/tree-view.js";

const page = document.querySelector(".op-page");
const desk = page && page.querySelector(".op-desk");
const data = document.getElementById("op-data");

if (desk && data) {
  const openings = JSON.parse(data.textContent);
  // Session needs one opening; with none published, an empty tree keeps the
  // board and the name lookup working.
  const list = openings.length ? openings : [{ slug: "", opening: "", side: "white", group: "e4", order: 0, summary: [], nodes: [] }];
  let hash = "";
  try { hash = decodeURIComponent(location.hash.slice(1)); } catch {}
  const session = new Session(list, hash);

  page.querySelector(".op-fallback").remove();
  desk.hidden = false;
  if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    const cols = [".op-index", ".op-board-col", ".op-name", ".op-tree"].map((s) => desk.querySelector(s)).filter((c) => c && !c.hidden);
    gsap.from(cols, { autoAlpha: 0, y: 14, duration: 0.5, ease: "power2.out", stagger: 0.07, clearProps: "opacity,visibility,transform" });
  }

  const buttons = Object.fromEntries([...desk.querySelectorAll(".op-ctrl")].map((b) => [b.dataset.op, b]));
  let legal = null;
  let drawn = false;

  const board = new Board(desk.querySelector("[data-op-board]"), {
    pieceUrl: (code) => `/images/pieces/merida/${code}.svg`,
    ranks: desk.querySelector("[data-op-ranks]"),
    files: desk.querySelector("[data-op-files]"),
    targets: (from) => {
      if (!legal) legal = new Chess(session.fen());
      return legal.moves({ square: from, verbose: true }).map((m) => m.to);
    },
    onMove: (from, to) => {
      const r = resolveMove(session.fen(), from, to);
      if (!r) return;
      if (r.promotion) {
        board.askPromotion(r.options).then((san) => {
          if (san) act(() => session.play(san), true);
        });
        return;
      }
      act(() => session.play(r.san), true);
    },
  });

  const index = createIndex(desk.querySelector(".op-index"), {
    onSelect: (slug) => act(() => session.select(slug), false),
  });

  const panel = createNamePanel(desk.querySelector("[data-op-name]"), {
    nodeOf: (id) => session.index[session.selectedIndex].byId.get(id),
    onJump: (ply) => {
      const step = Math.abs(ply - session.cursor) === 1;
      act(() => {
        while (session.cursor > ply) session.back();
        while (session.cursor < ply) session.forward();
      }, step);
    },
  });

  const tree = createTreeView(desk.querySelector(".op-tree"), {
    onGo: (id) => act(() => session.goTo(id), false),
  });

  function act(fn, animate) {
    fn();
    render(animate);
  }

  function render(animate) {
    legal = null;
    const opening = session.openings[session.selectedIndex];
    const view = session.view();
    board.setOrientation(session.orientation, drawn);
    drawn = true;
    board.set(session.fen(), { lastMove: session.lastMove(), animate });
    if (openings.length) index.render(opening.slug, opening.group);
    panel.render(view, session.line, session.cursor, { animate: true, opening });
    tree.render(openings.length ? opening : null, view, { animate: true });
    buttons.back.disabled = session.cursor === 0;
    buttons.forward.disabled = session.cursor >= session.line.length;
    buttons.reset.disabled = session.cursor === 0 && !session.userFlipped;
    if (openings.length && location.hash.slice(1) !== opening.slug) {
      history.replaceState(null, "", `#${opening.slug}`);
    }
  }

  buttons.flip.addEventListener("click", () => act(() => session.flip(), false));
  buttons.back.addEventListener("click", () => act(() => session.back(), true));
  buttons.forward.addEventListener("click", () => act(() => session.forward(), true));
  buttons.reset.addEventListener("click", () => act(() => session.reset(), false));

  document.addEventListener("keydown", (e) => {
    if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
    const t = e.target;
    if (t.closest && t.closest("input, select, textarea, [contenteditable]")) return;
    const key = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    if (key === "ArrowLeft" || key === "a") act(() => session.back(), true);
    else if (key === "ArrowRight" || key === "d") act(() => session.forward(), true);
    else if (key === "Home" || key === "r") act(() => session.reset(), false);
    else if (key === "f") act(() => session.flip(), false);
    else return;
    e.preventDefault();
  });

  render(false);
  if (document.fonts) document.fonts.ready.then(() => { tree.refresh(); index.refresh(); });
  window.addEventListener("resize", () => { index.refresh(); tree.refresh(); });

  const later = window.requestIdleCallback || ((fn) => setTimeout(fn, 0));
  later(() => {
    fetch("/openings/names.json")
      .then((r) => (r.ok ? r.json() : null))
      .then((table) => {
        if (!table) return;
        session.names = table;
        panel.render(session.view(), session.line, session.cursor, { animate: false, opening: session.openings[session.selectedIndex] });
      })
      .catch(() => {});
  });

  if (location.hostname === "localhost" || location.hostname === "127.0.0.1") {
    window.op = { session, board };
  }
}
