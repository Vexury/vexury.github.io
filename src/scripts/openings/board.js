import { gsap } from "gsap";
import { Draggable } from "gsap/Draggable";
import { squareAt } from "./moves.js";

gsap.registerPlugin(Draggable);

const FILES = "abcdefgh";
const GLIDE = 0.18;

function parsePlacement(fen) {
  const map = new Map();
  fen.split(" ")[0].split("/").forEach((row, i) => {
    let file = 0;
    for (const ch of row) {
      if (ch >= "1" && ch <= "8") { file += Number(ch); continue; }
      const white = ch === ch.toUpperCase();
      map.set(FILES[file] + (8 - i), (white ? "w" : "b") + ch.toUpperCase());
      file++;
    }
  });
  return map;
}

function sqIndex(sq) {
  return { file: FILES.indexOf(sq[0]), rank: Number(sq[1]) - 1 };
}

function reduced() {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export class Board {
  constructor(el, { pieceUrl, onMove, targets }) {
    this.el = el;
    this.pieceUrl = pieceUrl;
    this.onMove = onMove;
    this.targets = targets;
    this.orientation = "white";
    this.fen = "8/8/8/8/8/8/8/8 w - - 0 1";
    this.pieces = [];
    this.squares = new Map();
    this.selected = null;
    this.rev = 0;
    this.lastDragEnd = 0;
    this.promo = null;

    el.classList.add("op-board");
    el.style.position = "relative";
    el.style.display = "grid";
    el.style.gridTemplateColumns = "repeat(8, 1fr)";
    el.style.gridTemplateRows = "repeat(8, 1fr)";
    el.style.touchAction = "manipulation";

    for (let rank = 0; rank < 8; rank++) {
      for (let file = 0; file < 8; file++) {
        const sq = document.createElement("div");
        sq.className = "op-sq " + ((file + rank) % 2 === 0 ? "op-sq--dark" : "op-sq--light");
        sq.dataset.square = FILES[file] + (rank + 1);
        this.squares.set(FILES[file] + (rank + 1), sq);
      }
    }
    this.layer = document.createElement("div");
    this.layer.className = "op-pieces";
    Object.assign(this.layer.style, { position: "absolute", inset: "0", pointerEvents: "none" });
    el.appendChild(this.layer);
    this.layout();

    this.onClick = (e) => this.handleClick(e);
    el.addEventListener("click", this.onClick);
  }

  layout() {
    const white = this.orientation === "white";
    const order = [];
    for (let row = 0; row < 8; row++) {
      for (let col = 0; col < 8; col++) {
        order.push(FILES[white ? col : 7 - col] + (white ? 8 - row : row + 1));
      }
    }
    order.forEach((sq) => this.el.insertBefore(this.squares.get(sq), this.layer));
    // Ranks on the left edge, files along the bottom, as seen from this side.
    for (const c of this.el.querySelectorAll(".op-coord")) c.remove();
    order.forEach((sq, i) => {
      if (i % 8 === 0) this.coord(sq, sq[1], "op-coord--rank");
      if (i >= 56) this.coord(sq, sq[0], "op-coord--file");
    });
  }

  coord(sq, text, cls) {
    const span = document.createElement("span");
    span.className = "op-coord " + cls;
    span.textContent = text;
    span.setAttribute("aria-hidden", "true");
    this.squares.get(sq).appendChild(span);
  }

  pos(sq) {
    const { file, rank } = sqIndex(sq);
    const white = this.orientation === "white";
    return { xPercent: (white ? file : 7 - file) * 100, yPercent: (white ? 7 - rank : rank) * 100 };
  }

  makePiece(sq, code) {
    const img = document.createElement("img");
    img.className = "op-piece";
    img.src = this.pieceUrl(code);
    img.alt = "";
    img.draggable = false;
    Object.assign(img.style, {
      position: "absolute", left: "0", top: "0", width: "12.5%", height: "12.5%",
      pointerEvents: "auto", userSelect: "none",
    });
    this.layer.appendChild(img);
    const piece = { el: img, sq, code, drag: null };
    gsap.set(img, { ...this.pos(sq), x: 0, y: 0 });
    piece.drag = Draggable.create(img, {
      type: "x,y",
      bounds: this.el,
      cursor: "grab",
      activeCursor: "grabbing",
      onDragStart: () => this.showSelection(piece.sq),
      onDragEnd: () => this.drop(piece),
    })[0];
    return piece;
  }

  place(piece, animate) {
    const to = { ...this.pos(piece.sq), x: 0, y: 0 };
    gsap.killTweensOf(piece.el);
    if (animate && !reduced()) {
      piece.el.style.zIndex = "2";
      gsap.to(piece.el, {
        ...to, duration: GLIDE, ease: "power2.out",
        onComplete: () => { piece.el.style.zIndex = ""; },
      });
    } else {
      piece.el.style.zIndex = "";
      gsap.set(piece.el, to);
    }
  }

  set(fen, { lastMove = null, animate = false } = {}) {
    this.rev++;
    this.closePromo(null);
    this.clearSelection();
    this.fen = fen;

    const want = parsePlacement(fen);
    const free = [];
    const kept = [];
    for (const p of this.pieces) {
      if (want.get(p.sq) === p.code) { want.delete(p.sq); kept.push({ p, moved: false }); }
      else free.push(p);
    }
    const needed = [...want].sort((a, b) => (lastMove && b[0] === lastMove.to) - (lastMove && a[0] === lastMove.to));
    for (const [sq, code] of needed) {
      const same = free.filter((p) => p.code === code);
      let pick = null;
      if (same.length) {
        const t = sqIndex(sq);
        const dist = (p) => { const s = sqIndex(p.sq); return Math.abs(s.file - t.file) + Math.abs(s.rank - t.rank); };
        pick = (lastMove && sq === lastMove.to && same.find((p) => p.sq === lastMove.from))
          || same.reduce((a, b) => (dist(b) < dist(a) ? b : a));
        free.splice(free.indexOf(pick), 1);
        pick.sq = sq;
        kept.push({ p: pick, moved: true });
      } else {
        kept.push({ p: this.makePiece(sq, code), moved: false, fresh: true });
      }
    }
    for (const p of free) {
      gsap.killTweensOf(p.el);
      p.drag.kill();
      p.el.remove();
    }
    this.pieces = kept.map((k) => k.p);
    for (const k of kept) {
      if (!k.fresh) this.place(k.p, animate && k.moved);
    }
    this.markLast(lastMove);
  }

  // Animated, the frame turns half a circle while the pieces turn back so
  // they stay upright. At the end the board is laid out in the new
  // orientation, which looks the same as the turned one.
  setOrientation(o, animate = false) {
    if (this.turn) this.turn.progress(1);
    if (o === this.orientation) return;
    this.rev++;
    this.closePromo(null);
    this.clearSelection();
    const apply = () => {
      this.turn = null;
      this.orientation = o;
      this.layout();
      for (const p of this.pieces) this.place(p, false);
    };
    const frame = this.el.parentElement;
    if (!animate || reduced() || !frame) {
      apply();
      return;
    }
    // The frame settles back a little first, turns slowly, then comes forward
    // again; at 0.7 its turned corners stay inside its own square, so it never
    // sweeps over the panels.
    // The coordinates fade out for the turn and come back on the new edges.
    const els = this.pieces.map((p) => p.el);
    const coords = this.el.querySelectorAll(".op-coord");
    const turn = { a: 0 };
    this.turn = gsap.timeline({
      onComplete: () => {
        gsap.set(frame, { clearProps: "transform" });
        gsap.set(els, { rotation: 0 });
        apply();
        gsap.from(this.el.querySelectorAll(".op-coord"), { autoAlpha: 0, duration: 0.25, ease: "power1.out" });
      },
    })
      .to(coords, { autoAlpha: 0, duration: 0.15, ease: "power1.in" }, 0)
      .to(frame, { scale: 0.7, duration: 0.3, ease: "power2.out" }, 0)
      .to(turn, {
        a: 180,
        duration: 0.7,
        ease: "power2.inOut",
        onUpdate: () => {
          gsap.set(frame, { rotation: turn.a });
          gsap.set(els, { rotation: -turn.a });
        },
      }, 0.08)
      .to(frame, { scale: 1, duration: 0.32, ease: "power2.inOut" }, 0.56);
  }

  markLast(lastMove) {
    for (const sq of this.squares.values()) sq.classList.remove("op-sq--last");
    if (!lastMove) return;
    this.squares.get(lastMove.from).classList.add("op-sq--last");
    this.squares.get(lastMove.to).classList.add("op-sq--last");
  }

  showSelection(from) {
    this.clearSelection();
    this.selected = from;
    this.squares.get(from).classList.add("op-sq--selected");
    for (const to of this.targets(from)) {
      const sq = this.squares.get(to);
      if (this.pieces.some((p) => p.sq === to)) sq.classList.add("op-sq--capture");
      const dot = document.createElement("span");
      dot.className = "op-dot";
      sq.appendChild(dot);
    }
  }

  clearSelection() {
    this.selected = null;
    for (const sq of this.squares.values()) {
      sq.classList.remove("op-sq--selected", "op-sq--capture");
      sq.querySelectorAll(".op-dot").forEach((d) => d.remove());
    }
  }

  drop(piece) {
    this.lastDragEnd = performance.now();
    const r = piece.el.getBoundingClientRect();
    const b = this.el.getBoundingClientRect();
    const to = squareAt(r.left + r.width / 2 - b.left, r.top + r.height / 2 - b.top, b.width, this.orientation);
    const from = piece.sq;
    const rev = this.rev;
    this.clearSelection();
    if (to && to !== from) this.onMove(from, to);
    if (rev === this.rev) this.place(piece, true);
  }

  handleClick(e) {
    if (performance.now() - this.lastDragEnd < 150) return;
    if (e.target.closest(".op-promo")) return;
    const b = this.el.getBoundingClientRect();
    const sq = squareAt(e.clientX - b.left, e.clientY - b.top, b.width, this.orientation);
    if (!sq) return;
    if (this.selected && this.targets(this.selected).includes(sq)) {
      const from = this.selected;
      this.clearSelection();
      this.onMove(from, sq);
      return;
    }
    if (sq !== this.selected && this.pieces.some((p) => p.sq === sq) && this.targets(sq).length) {
      this.showSelection(sq);
    } else {
      this.clearSelection();
    }
  }

  askPromotion(options) {
    this.closePromo(null);
    const target = options[0].match(/([a-h][1-8])=/)[1];
    const color = this.fen.split(" ")[1] === "w" ? "w" : "b";
    const { xPercent, yPercent } = this.pos(target);
    const col = xPercent / 100;
    const row = yPercent / 100;
    const top = row < 4 ? row : row - 3;

    const scrim = document.createElement("div");
    scrim.className = "op-promo-scrim";
    Object.assign(scrim.style, { position: "absolute", inset: "0", zIndex: "9" });
    const panel = document.createElement("div");
    panel.className = "op-promo";
    panel.setAttribute("role", "group");
    panel.setAttribute("aria-label", "Promote to");
    Object.assign(panel.style, {
      position: "absolute", left: col * 12.5 + "%", top: top * 12.5 + "%",
      width: "12.5%", height: "50%", zIndex: "10", display: "flex",
      flexDirection: row < 4 ? "column" : "column-reverse",
    });
    const names = { Q: "Queen", R: "Rook", B: "Bishop", N: "Knight" };
    return new Promise((resolve) => {
      const onKey = (e) => { if (e.key === "Escape") this.closePromo(null); };
      for (const san of options) {
        const letter = san.match(/=([QRBN])/)[1];
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "op-promo-btn";
        btn.setAttribute("aria-label", names[letter]);
        Object.assign(btn.style, { flex: "1 1 0", minHeight: "0", padding: "0", border: "0", background: "none", cursor: "pointer" });
        const img = document.createElement("img");
        img.className = "op-piece";
        img.src = this.pieceUrl(color + letter);
        img.alt = "";
        img.draggable = false;
        Object.assign(img.style, { width: "100%", height: "100%", display: "block" });
        btn.appendChild(img);
        btn.addEventListener("click", (e) => { e.stopPropagation(); this.closePromo(san); });
        panel.appendChild(btn);
      }
      scrim.addEventListener("click", (e) => { e.stopPropagation(); this.closePromo(null); });
      this.el.append(scrim, panel);
      document.addEventListener("keydown", onKey);
      this.promo = { scrim, panel, onKey, resolve };
      panel.querySelector("button").focus();
    });
  }

  closePromo(result) {
    if (!this.promo) return;
    const { scrim, panel, onKey, resolve } = this.promo;
    this.promo = null;
    document.removeEventListener("keydown", onKey);
    scrim.remove();
    panel.remove();
    resolve(result);
  }

  destroy() {
    this.closePromo(null);
    this.el.removeEventListener("click", this.onClick);
    for (const p of this.pieces) p.drag.kill();
  }
}
