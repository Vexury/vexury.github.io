import { gsap } from "gsap";
import { ScrollToPlugin } from "gsap/ScrollToPlugin";
import { layoutTree } from "./tree-layout.js";
import { esc } from "./panels.js";

gsap.registerPlugin(ScrollToPlugin);

const NS = "http://www.w3.org/2000/svg";
const BOX_H = 26;
const MID = BOX_H / 2;
const GAP = 28;
const PAD = 14;
const R = 6;
const OFF = "\u0000off";
const NOTE_MAX = 320;

const reduced = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
// Phones and the one-screen desk show the tree as an indented list.
const listMode = window.matchMedia("(max-width: 640px), (min-width: 1140px) and (min-height: 600px)");

function el(tag, attrs, parent) {
  const e = document.createElementNS(NS, tag);
  for (const k in attrs) e.setAttribute(k, attrs[k]);
  if (parent) parent.appendChild(e);
  return e;
}

function fit(textEl, full, max) {
  textEl.textContent = full;
  if (textEl.getComputedTextLength() <= max) return;
  let n = full.length;
  while (n > 1) {
    n--;
    textEl.textContent = full.slice(0, n).trimEnd() + "…";
    if (textEl.getComputedTextLength() <= max) return;
  }
}

function elbow(sx, sy, tx, ex, ey) {
  if (Math.abs(ey - sy) < 0.5) return `M${sx} ${sy}H${ex}`;
  const r = Math.min(R, Math.abs(ey - sy) / 2, Math.max(0, tx - sx), Math.max(0, ex - tx));
  const d = ey > sy ? 1 : -1;
  return `M${sx} ${sy}H${tx - r}Q${tx} ${sy} ${tx} ${sy + d * r}V${ey - d * r}Q${tx} ${ey} ${tx + r} ${ey}H${ex}`;
}

function linkPath(a, b) {
  const ax = a.x + a.rw / 2;
  const bx = b.x + b.rw / 2;
  const up = b.y < a.y;
  const ay = up ? a.y : a.y + BOX_H;
  const by = up ? b.y + BOX_H + 4 : b.y - 4;
  const k = Math.min(60, Math.abs(by - ay) / 2 + 10);
  return `M${ax} ${ay}C${ax} ${ay + (up ? -k : k)} ${bx} ${by + (up ? k : -k)} ${bx} ${by}`;
}

export function createTreeView(pane, { onGo }) {
  const body = pane.querySelector("[data-op-tree]");
  const nameEl = pane.querySelector("[data-op-tree-name]");
  const summaryEl = pane.querySelector("[data-op-tree-summary]");
  const toggle = pane.querySelector('[data-op="expand"]');

  let expandAll = false;
  const open = new Set();
  let slug = undefined;
  let args = null;
  let switching = null;
  let waiting = false;
  let mode = null;

  let scroller = null;
  let svg = null;
  let gEdges = null;
  let gPath = null;
  let gLinks = null;
  let gBoxes = null;
  const boxEls = new Map();
  const shown = new Map();
  let amberPrev = new Set();
  let moveTween = null;
  let mark = null;
  let markPlaced = false;

  toggle.addEventListener("click", () => {
    expandAll = !expandAll;
    if (!expandAll) open.clear();
    toggle.textContent = expandAll ? "fold" : "expand all";
    toggle.setAttribute("aria-pressed", String(expandAll));
    if (args) draw(true);
  });

  listMode.addEventListener("change", () => {
    if (args) draw(false);
  });

  function activate(box) {
    if (box.more > 0) open.add(box.id);
    onGo(box.id);
  }

  function inputs() {
    const { opening, view } = args;
    let nodes = opening.nodes;
    let currentId = view.pathIds.length ? view.pathIds[view.pathIds.length - 1] : null;
    let inlineTag = null;
    if (view.leftAt) {
      const anchor = nodes.find((n) => n.id === view.leftAt.id);
      const hasKids = nodes.some((n) => n.parent === view.leftAt.id);
      const tag = `left your tree after ${view.leftAt.by}`;
      if (hasKids) {
        nodes = [...nodes, { id: OFF, parent: anchor.id, san: "", ply: anchor.ply + 1, key: OFF, tag }];
        currentId = OFF;
      } else {
        inlineTag = { id: anchor.id, tag };
      }
    }
    const layout = layoutTree(nodes, { currentId, expandAll, open });
    if (view.leftAt && currentId === OFF) {
      const off = layout.boxes.find((b) => b.id === OFF);
      off.tag = nodes[nodes.length - 1].tag;
    }
    const here = view.node ? view.node.id : null;
    return { layout, here, inlineTag };
  }

  function draw(animate) {
    const wantMode = listMode.matches ? "list" : "svg";
    if (wantMode !== mode) {
      mode = wantMode;
      body.textContent = "";
      boxEls.clear();
      shown.clear();
      amberPrev = new Set();
      svg = null;
      mark = null;
      markPlaced = false;
      animate = false;
    }
    if (mode === "list") drawList(animate);
    else drawSvg(animate);
  }

  // ── Phone: indented list of the visible boxes ──
  function drawList(animate) {
    const { layout, here, inlineTag } = inputs();
    const kids = new Map(layout.boxes.map((b) => [b.id, []]));
    const roots = [];
    for (const b of layout.boxes) (b.parent === null ? roots : kids.get(b.parent)).push(b);
    const ul = document.createElement("ul");
    ul.className = "op-tree-list";
    const add = (b) => {
      const li = document.createElement("li");
      li.style.setProperty("--depth", b.depth);
      if (b.onPath) li.classList.add("is-path");
      if (b.id === OFF) {
        li.classList.add("is-off");
        li.innerHTML = `<span class="op-tag">${b.tag}</span>`;
      } else {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "op-tree-row";
        if (b.nodeIds.includes(here)) btn.classList.add("is-current");
        const parts = b.label.split(" ");
        const cur = b.nodeIds.indexOf(here);
        btn.innerHTML =
          `<span class="op-mono">${parts.map((p, i) => `<span class="${i === cur ? "is-here" : cur >= 0 && i > cur ? "is-ahead" : ""}">${p}</span>`).join(" ")}</span>` +
          (b.name ? `<span class="op-tree-name">${esc(b.name)}</span>` : "") +
          (b.more ? `<span class="op-more-n">+${b.more}</span>` : "");
        btn.addEventListener("click", () => activate(b));
        li.appendChild(btn);
      }
      ul.appendChild(li);
      if (inlineTag && inlineTag.id === b.id) {
        const t = document.createElement("li");
        t.className = "is-off";
        t.style.setProperty("--depth", b.depth + 1);
        t.innerHTML = `<span class="op-tag">${inlineTag.tag}</span>`;
        ul.appendChild(t);
      }
      kids.get(b.id).forEach(add);
    };
    roots.forEach(add);
    body.textContent = "";
    body.appendChild(ul);
    if (!mark) {
      mark = document.createElement("span");
      mark.className = "op-tree-mark";
      mark.setAttribute("aria-hidden", "true");
    }
    body.appendChild(mark);
    placeMark(ul.querySelector(".op-tree-row.is-current") || ul.querySelector(".is-off .op-tag"), animate);
  }

  // One amber frame glides from row to row; the list column scrolls the
  // current row into view inside itself.
  function placeMark(row, animate) {
    const slow = animate && markPlaced && !reduced();
    if (!row) {
      // A hidden mark still counts as overflow, so park it at the top or it
      // keeps a shorter list scrollable past its end.
      gsap.set(mark, { autoAlpha: 0, x: 0, y: 0, width: 0, height: 0 });
      markPlaced = false;
      return;
    }
    const r = row.getBoundingClientRect();
    const o = body.getBoundingClientRect();
    const top = r.top - o.top + body.scrollTop;
    const to = { x: r.left - o.left, y: top, width: r.width, height: r.height, autoAlpha: 1 };
    if (slow) gsap.to(mark, { ...to, duration: 0.32, ease: "power2.out", overwrite: true });
    else gsap.set(mark, to);
    markPlaced = true;
    const view = body.clientHeight;
    if (body.scrollHeight <= view) return;
    const at = body.scrollTop;
    if (top >= at + 24 && top + r.height <= at + view - 24) return;
    const y = Math.max(0, Math.min(top - view * 0.3, body.scrollHeight - view));
    // "auto" only replaces an earlier scroll: overwrite: true would also kill the
    // fade-in of an opening switch that is running on the same element.
    gsap.to(body, { scrollTo: { y, autoKill: true }, duration: slow ? 0.45 : 0, ease: "power2.out", overwrite: "auto" });
  }

  // ── Desktop: one SVG ──
  function ensureSvg() {
    if (svg) return;
    scroller = document.createElement("div");
    scroller.className = "op-tree-scroll";
    svg = el("svg", { class: "op-tree-svg", role: "group", "aria-label": "Move tree" });
    const defs = el("defs", {}, svg);
    const marker = el("marker", { id: "op-arrow", viewBox: "0 0 10 10", refX: "8", refY: "5", markerWidth: "7", markerHeight: "7", orient: "auto-start-reverse" }, defs);
    el("path", { d: "M2 1L8 5L2 9", class: "op-link-head" }, marker);
    const root = el("g", { transform: `translate(${PAD} ${PAD})` }, svg);
    gLinks = el("g", { class: "op-links" }, root);
    gEdges = el("g", { class: "op-edges" }, root);
    gPath = el("g", { class: "op-edges op-edges--path" }, root);
    gBoxes = el("g", { class: "op-boxes" }, root);
    scroller.appendChild(svg);
    body.appendChild(scroller);
  }

  function boxEl(b) {
    let g = boxEls.get(b.id);
    if (g) return { g, fresh: false };
    g = el("g", { class: "op-box" });
    if (b.id !== OFF) {
      g.setAttribute("tabindex", "0");
      g.setAttribute("role", "button");
      g.addEventListener("click", () => activate(g.__box));
      g.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          activate(g.__box);
        }
      });
    }
    gBoxes.appendChild(g);
    boxEls.set(b.id, g);
    return { g, fresh: true };
  }

  function fillBox(g, b, here, colRight, leaf, inlineTag) {
    g.__box = b;
    g.textContent = "";
    if (b.id === OFF) {
      g.setAttribute("class", "op-box op-box--off");
      const t = el("text", { class: "op-t-tag", x: 8, y: MID + 4 }, g);
      t.textContent = b.tag;
      const w = t.getComputedTextLength() + 16;
      const rect = el("rect", { width: w, height: BOX_H, rx: R }, null);
      g.insertBefore(rect, t);
      b.rw = w;
      b.right = w;
      return;
    }
    const cur = b.nodeIds.indexOf(here);
    g.setAttribute("class", "op-box" + (b.onPath ? " is-path" : "") + (cur >= 0 ? " is-current" : ""));
    const rect = el("rect", { height: BOX_H, rx: R }, g);
    const label = el("text", { class: "op-t-label", y: MID + 4.5 }, g);
    b.label.split(" ").forEach((part, i) => {
      if (i) label.appendChild(document.createTextNode(" "));
      const span = el("tspan", {}, label);
      span.textContent = part;
      if (i === cur) span.setAttribute("class", "is-here");
      else if (cur >= 0 && i > cur) span.setAttribute("class", "is-ahead");
    });
    const lw = label.getComputedTextLength();
    const rw = Math.round(lw + 20);
    rect.setAttribute("width", rw);
    label.setAttribute("x", 10);
    b.rw = rw;
    let x = rw + 10;
    let right = rw;
    if (b.name) {
      const name = el("text", { class: "op-t-name", x, y: MID + 4 }, g);
      name.textContent = b.name;
      x += name.getComputedTextLength() + 8;
      right = x - 8;
    }
    if (b.more) {
      const more = el("text", { class: "op-t-more", x, y: MID + 4 }, g);
      more.textContent = `+${b.more}`;
      x += more.getComputedTextLength() + 8;
      right = x - 8;
    }
    if (b.note) {
      const below = !!b.name;
      const nx = below ? rw + 10 : x;
      const note = el("text", { class: "op-t-note", x: nx, y: below ? MID + 19 : MID + 4 }, g);
      const max = leaf ? NOTE_MAX : colRight - b.x - nx;
      fit(note, b.note, Math.max(40, max));
      const t = el("title", {}, note);
      t.textContent = b.note;
      const end = nx + note.getComputedTextLength();
      if (!below) right = end;
      b.noteRight = end;
    }
    if (inlineTag && inlineTag.id === b.id) {
      const tg = el("g", { class: "op-box--off", transform: `translate(${right + 14} 0)` }, g);
      const t = el("text", { class: "op-t-tag", x: 8, y: MID + 4 }, tg);
      t.textContent = inlineTag.tag;
      const w = t.getComputedTextLength() + 16;
      tg.insertBefore(el("rect", { width: w, height: BOX_H, rx: R }), t);
      b.noteRight = Math.max(b.noteRight || 0, right + 14 + w);
    }
    b.right = right;
    const aria = [b.label, b.name, b.more ? `${b.more} more moves` : ""].filter(Boolean).join(", ");
    g.setAttribute("aria-label", aria);
    if (cur >= 0) g.setAttribute("aria-current", "step");
    else g.removeAttribute("aria-current");
  }

  function drawSvg(animate) {
    ensureSvg();
    const { layout, here, inlineTag } = inputs();
    const byId = new Map(layout.boxes.map((b) => [b.id, b]));
    const depthX = [];
    for (const b of layout.boxes) depthX[b.depth] = b.x;
    const colRight = (d) => (depthX[d + 1] !== undefined ? depthX[d + 1] - GAP : Infinity);
    const hasKids = new Set(layout.edges.map((e) => e.from));

    if (moveTween) moveTween.kill();
    const keep = new Set(layout.boxes.map((b) => b.id));
    for (const [id, g] of boxEls) {
      if (!keep.has(id)) {
        gsap.killTweensOf(g);
        g.remove();
        boxEls.delete(id);
        shown.delete(id);
      }
    }

    const fresh = [];
    let width = layout.width;
    for (const b of layout.boxes) {
      const { g, fresh: isNew } = boxEl(b);
      fillBox(g, b, here, colRight(b.depth), !hasKids.has(b.id), inlineTag);
      width = Math.max(width, b.x + Math.max(b.right, b.noteRight || 0));
      if (isNew || !shown.has(b.id)) fresh.push(b);
    }
    gBoxes.append(...layout.boxes.map((b) => boxEls.get(b.id)));

    const from = new Map();
    for (const b of layout.boxes) from.set(b.id, shown.get(b.id) || { x: b.x, y: b.y });
    const height = layout.height + 2 * PAD + 14;
    const prevW = Number(svg.getAttribute("width")) || 0;
    const prevH = Number(svg.getAttribute("height")) || 0;
    const finalW = Math.ceil(width + 2 * PAD);
    const move = animate && !reduced() && layout.boxes.some((b) => {
      const f = from.get(b.id);
      return f.x !== b.x || f.y !== b.y;
    });
    svg.setAttribute("width", move ? Math.max(prevW, finalW) : finalW);
    svg.setAttribute("height", move ? Math.max(prevH, height) : height);

    // Edges: neutral for all, amber over the path, dashed into the off-tree tag.
    gEdges.textContent = "";
    gPath.textContent = "";
    gLinks.textContent = "";
    const edgeEls = layout.edges.map((e) => {
      const off = e.to === OFF;
      const path = el("path", { class: off ? "op-edge op-edge--off" : "op-edge" }, off ? gPath : gEdges);
      let amber = null;
      if (e.onPath && !off) amber = el("path", { class: "op-edge op-edge--amber" }, gPath);
      return { e, path, amber };
    });
    const linkEls = layout.links.map((l) => ({ l, path: el("path", { class: "op-link", "marker-end": "url(#op-arrow)" }, gLinks) }));

    const amberNow = new Set(layout.edges.filter((e) => e.onPath && e.to !== OFF).map((e) => e.to));
    const drawIn = new Map();
    if (animate && !reduced()) {
      for (const id of amberNow) if (!amberPrev.has(id)) drawIn.set(id, { p: 0 });
    }
    amberPrev = amberNow;

    const state = { t: move ? 0 : 1 };
    const pos = (id) => {
      const b = byId.get(id);
      const f = from.get(id);
      return { x: f.x + (b.x - f.x) * state.t, y: f.y + (b.y - f.y) * state.t };
    };

    function frame() {
      for (const b of layout.boxes) {
        const p = pos(b.id);
        shown.set(b.id, p);
        boxEls.get(b.id).setAttribute("transform", `translate(${p.x} ${p.y})`);
      }
      for (const { e, path, amber } of edgeEls) {
        const a = byId.get(e.from);
        const b = byId.get(e.to);
        const pa = pos(a.id);
        const pb = pos(b.id);
        const sx = pa.x + a.right + 6;
        const tx = Math.max(sx + 4, pa.x + (colRight(a.depth) - a.x) + GAP / 2);
        const d = elbow(sx, pa.y + MID, Math.min(tx, pb.x - 4), pb.x, pb.y + MID);
        path.setAttribute("d", d);
        if (amber) {
          amber.setAttribute("d", d);
          const di = drawIn.get(e.to);
          if (di && di.p < 1) {
            const len = amber.getTotalLength();
            amber.style.strokeDasharray = `${len}`;
            amber.style.strokeDashoffset = `${len * (1 - di.p)}`;
          } else {
            amber.style.strokeDasharray = "";
            amber.style.strokeDashoffset = "";
          }
        }
      }
      for (const { l, path } of linkEls) {
        const a = { ...byId.get(l.from), ...pos(l.from) };
        const b = { ...byId.get(l.to), ...pos(l.to) };
        path.setAttribute("d", linkPath(a, b));
      }
    }

    frame();
    const tl = gsap.timeline({
      onUpdate: frame,
      onComplete: () => {
        frame();
        svg.setAttribute("width", finalW);
        svg.setAttribute("height", height);
      },
    });
    if (move) tl.to(state, { t: 1, duration: 0.3, ease: "power2.out" }, 0);
    for (const di of drawIn.values()) tl.to(di, { p: 1, duration: 0.25, ease: "power1.out" }, move ? 0.05 : 0);
    const fadeIn = fresh.map((b) => boxEls.get(b.id));
    if (animate && !reduced() && fadeIn.length) {
      tl.fromTo(fadeIn, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.2, ease: "power1.out" }, move ? 0.1 : 0);
    } else if (fadeIn.length) {
      gsap.set(fadeIn, { autoAlpha: 1 });
    }
    if (!tl.getChildren().length) tl.kill();
    moveTween = tl;

    const focus = here ? layout.boxes.find((b) => b.nodeIds.includes(here)) : byId.get(OFF) || (inlineTag && byId.get(inlineTag.id));
    if (focus) scrollTo(focus, animate);
  }

  function scrollTo(b, animate) {
    const left = b.x + PAD;
    const right = b.x + PAD + Math.max(b.right, b.noteRight || 0);
    const view = scroller.clientWidth;
    const at = scroller.scrollLeft;
    if (left >= at + 16 && right <= at + view - 16) return;
    const x = Math.max(0, Math.min(left - view * 0.25, scroller.scrollWidth - view));
    gsap.to(scroller, { scrollTo: { x, autoKill: true }, duration: animate && !reduced() ? 0.4 : 0, ease: "power2.out", overwrite: "auto" });
  }

  function setHead(opening) {
    nameEl.textContent = opening.opening;
    summaryEl.textContent = opening.summary.join(", ");
  }

  return {
    // Text widths are measured, so redraw once the web fonts are in.
    refresh() {
      if (args && args.opening && args.opening.nodes.length && !waiting) draw(false);
    },
    render(opening, view, { animate }) {
      args = { opening, view };
      if (!opening || !opening.nodes.length) return;
      if (slug === undefined) {
        slug = opening.slug;
        setHead(opening);
        draw(false);
        return;
      }
      if (opening.slug !== slug) {
        slug = opening.slug;
        open.clear();
        const targets = [nameEl.parentNode, body];
        if (switching) switching.kill();
        if (reduced()) {
          setHead(opening);
          amberPrev = new Set();
          body.scrollTop = 0;
          draw(false);
          return;
        }
        waiting = true;
        switching = gsap.timeline()
          .to(targets, { autoAlpha: 0, duration: 0.15, ease: "power1.in" })
          .add(() => {
            waiting = false;
            setHead(args.opening);
            amberPrev = new Set();
            body.scrollTop = 0;
            draw(false);
          })
          .to(targets, { autoAlpha: 1, duration: 0.2, ease: "power1.out" });
        return;
      }
      if (waiting) return;
      draw(animate);
    },
  };
}
