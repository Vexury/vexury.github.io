import { gsap } from "gsap";

const reduced = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const SECTIONS = [
  ["idea", "Idea"],
  ["white", "White wants"],
  ["black", "Black wants"],
  ["watch", "Watch out"],
];

export const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const text = (v) => (Array.isArray(v) ? v.join(" ") : v || "");

export function moveLabel(ply, san) {
  const num = Math.ceil(ply / 2);
  return ply % 2 === 1 ? `${num}.${san}` : `${num}...${san}`;
}

// Index: group chips, opening rows with the moving amber edge, and the select
// that replaces both below 1140px.
export function createIndex(root, { onSelect }) {
  const chips = [...root.querySelectorAll(".op-chip")];
  const rows = [...root.querySelectorAll(".op-row")];
  const mark = root.querySelector(".op-rows-mark");
  const select = document.querySelector("[data-op-select]");
  let group = null;
  let selected = null;
  let placed = false;

  for (const chip of chips) {
    const has = rows.some((r) => r.dataset.group === chip.dataset.group);
    chip.disabled = !has;
    chip.addEventListener("click", () => {
      group = chip.dataset.group;
      paint(false);
    });
  }
  for (const row of rows) row.addEventListener("click", () => onSelect(row.dataset.slug));
  if (select) select.addEventListener("change", () => onSelect(select.value));

  function paint(animate) {
    for (const chip of chips) {
      const on = chip.dataset.group === group;
      chip.classList.toggle("active", on);
      chip.setAttribute("aria-pressed", String(on));
    }
    let current = null;
    for (const row of rows) {
      row.hidden = row.dataset.group !== group;
      const on = row.dataset.slug === selected;
      row.setAttribute("aria-pressed", String(on));
      row.classList.toggle("is-selected", on);
      if (on && !row.hidden) current = row;
    }
    if (!mark) return;
    if (!current) {
      gsap.set(mark, { autoAlpha: 0 });
      placed = false;
      return;
    }
    const to = { x: current.offsetLeft, y: current.offsetTop, width: current.offsetWidth, height: current.offsetHeight, autoAlpha: 1 };
    if (animate && placed && !reduced()) gsap.to(mark, { ...to, duration: 0.3, ease: "power2.out", overwrite: true });
    else gsap.set(mark, to);
    placed = true;
  }

  return {
    render(slug, slugGroup) {
      const changed = slug !== selected;
      if (changed || group === null) group = slugGroup;
      selected = slug;
      if (select && select.value !== slug) select.value = slug;
      paint(changed);
    },
    refresh() {
      if (selected !== null) paint(false);
    },
  };
}

// Name panel: Lichess name, the line played so far, and the explanation of
// the current node. Text cross-fades when it changes.
export function createNamePanel(body, { onJump, nodeOf }) {
  let last = "";
  let ghost = null;
  let unfolded = false;
  let foldNode = null;

  body.addEventListener("click", (e) => {
    const mv = e.target.closest("[data-ply]");
    if (mv) {
      onJump(Number(mv.dataset.ply));
      return;
    }
    if (e.target.closest("[data-op-more]")) {
      unfolded = !unfolded;
      body.classList.toggle("is-unfolded", unfolded);
      const btn = body.querySelector("[data-op-more]");
      btn.setAttribute("aria-expanded", String(unfolded));
      btn.querySelector("span").textContent = unfolded ? "less" : "more";
    }
  });

  // Before the first move the panel introduces the selected opening: its
  // summary and the first explanation in its tree.
  function intro(o, line) {
    const side = o.side === "white" ? "White" : "Black";
    const summary = o.summary.length
      ? `<ul class="op-summary">${o.summary.map((s) => `<li>${esc(s)}</li>`).join("")}</ul>`
      : "";
    const first = o.nodes.find((n) => SECTIONS.some(([k]) => text(n[k])));
    return `<h2 class="op-family">${esc(o.opening)}</h2><p class="op-variation"><span>Starting position</span><span class="op-eco">You play ${side}</span></p>${line}${summary}` +
      (first ? explain(null, { node: first, inherited: true }, null) : "");
  }

  function header(h) {
    if (h.start) return `<h2 class="op-family">Starting position</h2>`;
    if (h.unknown) return `<h2 class="op-family">Unknown position</h2>`;
    const eco = h.eco ? `<span class="op-eco">${esc(h.eco)}</span>` : "";
    const variation = h.variation || eco ? `<p class="op-variation">${h.variation ? `<span>${esc(h.variation)}</span>` : ""}${eco}</p>` : "";
    return `<h2 class="op-family">${esc(h.family)}</h2>${variation}`;
  }

  function moves(line, cursor) {
    if (!line.length) return "";
    let out = "";
    line.forEach((san, i) => {
      const ply = i + 1;
      if (ply % 2 === 1) out += `<span class="op-mv-num">${(ply + 1) / 2}.</span>`;
      const state = ply === cursor ? " is-current" : ply > cursor ? " is-ahead" : "";
      const current = ply === cursor ? ' aria-current="step"' : "";
      out += `<button class="op-mv${state}" type="button" data-ply="${ply}"${current}>${esc(san)}</button>`;
    });
    return `<div class="op-moves" role="group" aria-label="Moves">${out}</div>`;
  }

  const fromLine = (n) => `<p class="op-from">From <span class="op-mono">${esc(moveLabel(n.ply, n.san))}</span></p>`;

  // The tree truncates notes, so the panel carries them in full. Off the tree,
  // the last matching node's note and explanation sit under its move.
  function explain(node, ex, anchor) {
    let head = "";
    if (anchor) {
      node = anchor;
      if (SECTIONS.some(([k]) => text(anchor[k]))) ex = { node: anchor, inherited: false };
      if (anchor.note || (ex && !ex.inherited)) head = fromLine(anchor);
    }
    const note = node && node.note ? `<p class="op-note">${esc(node.note)}</p>` : "";
    const parts = ex ? SECTIONS.filter(([k]) => text(ex.node[k])) : [];
    if (!parts.length) return note ? `<div class="op-explain">${head}${note}</div>` : "";
    const from = ex.inherited ? fromLine(ex.node) : "";
    const secs = parts.map(([k, title]) => `<section class="op-ex"><h3>${title}</h3><p>${esc(text(ex.node[k]))}</p></section>`).join("");
    const more = parts.length > 1
      ? `<button class="op-more" type="button" data-op-more aria-expanded="false"><span>more</span><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="6 9 12 15 18 9"/></svg></button>`
      : "";
    return `<div class="op-explain">${head}${note}${from}${secs}${more}</div>`;
  }

  function crossfade() {
    if (ghost) ghost.remove();
    const g = document.createElement("div");
    g.className = "op-name-ghost";
    g.setAttribute("aria-hidden", "true");
    g.innerHTML = body.innerHTML;
    body.parentNode.appendChild(g);
    ghost = g;
    gsap.to(g, { autoAlpha: 0, duration: 0.15, ease: "power1.out", onComplete: () => { g.remove(); if (ghost === g) ghost = null; } });
    gsap.fromTo(body, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.15, ease: "power1.out", overwrite: true });
  }

  return {
    render(view, line, cursor, { animate, opening }) {
      const anchor = view.leftAt && nodeOf ? nodeOf(view.pathIds[view.pathIds.length - 1]) : null;
      const html = view.header.start && opening && opening.slug
        ? intro(opening, moves(line, cursor))
        : header(view.header) + moves(line, cursor) + explain(view.node, view.explain, anchor);
      if (html === last) return;
      const focused = document.activeElement && body.contains(document.activeElement)
        ? document.activeElement.dataset.ply : null;
      if (animate && last && !reduced()) crossfade();
      const node = view.explain ? view.explain.node.id : null;
      if (node !== foldNode) {
        foldNode = node;
        unfolded = false;
        body.classList.remove("is-unfolded");
      }
      body.innerHTML = html;
      last = html;
      if (unfolded) {
        const btn = body.querySelector("[data-op-more]");
        if (btn) { btn.setAttribute("aria-expanded", "true"); btn.querySelector("span").textContent = "less"; }
      }
      if (focused) {
        const again = body.querySelector(`[data-ply="${focused}"]`);
        if (again) again.focus({ preventScroll: true });
      }
    },
  };
}
