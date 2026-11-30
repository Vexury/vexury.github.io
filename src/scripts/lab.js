import { gsap } from "gsap";

const root = document.querySelector("[data-lab]");
const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const C = {
  void: "#05080d",
  glass: "167,178,194",
  core: "#e6ebf2",
  dim: "#8e9aab",
  amber: "#FFA833",
};

function init() {
  document.documentElement.classList.add("lab-js");

  const sysBtns = [...root.querySelectorAll("a.lab-sys-btn")];
  const sections = [...root.querySelectorAll(".lab-sys")];
  let current = null;

  sysBtns.forEach((a) => {
    a.addEventListener("click", (ev) => {
      ev.preventDefault();
      showSystem(a.dataset.sys);
      history.replaceState(null, "", "#" + a.dataset.sys);
    });
  });

  sections.forEach((sec) => {
    const list = sec.querySelector("[role=listbox]");
    const btns = [...list.querySelectorAll(".lab-ev-btn")];
    btns.forEach((b, i) => {
      b.tabIndex = i === 0 ? 0 : -1;
      b.addEventListener("click", () => selectEvent(sec, b.dataset.ev));
    });
    list.addEventListener("keydown", (ev) => {
      const i = btns.indexOf(document.activeElement);
      if (i < 0) return;
      const step = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[ev.key];
      if (!step) return;
      ev.preventDefault();
      const n = (i + step + btns.length) % btns.length;
      btns[n].focus();
      selectEvent(sec, btns[n].dataset.ev);
    });
  });

  function showSystem(id, evId) {
    const sec = sections.find((s) => s.dataset.sys === id) || sections[0];
    sections.forEach((s) => (s.hidden = s !== sec));
    sysBtns.forEach((a) => a.toggleAttribute("aria-current", a.dataset.sys === sec.dataset.sys));
    if (sysBtns.length) sysBtns.find((a) => a.dataset.sys === sec.dataset.sys)?.setAttribute("aria-current", "true");
    current = sec;
    const active = sec.querySelector(".lab-ev[data-active]");
    selectEvent(sec, evId || active?.dataset.ev, true);
  }

  function selectEvent(sec, evId, instant) {
    const arts = [...sec.querySelectorAll(".lab-ev")];
    const next = arts.find((a) => a.dataset.ev === evId) || arts[0];
    const prev = arts.find((a) => a.hasAttribute("data-active") && a !== next);
    sec.querySelectorAll(".lab-ev-btn").forEach((b) => {
      const on = b.dataset.ev === next.dataset.ev;
      b.setAttribute("aria-selected", on);
      b.tabIndex = on ? 0 : -1;
    });
    arts.forEach((a) => {
      if (a !== next && a !== prev) a.removeAttribute("data-active");
      a.querySelectorAll("video").forEach((v) => a !== next && v.pause());
    });
    next.setAttribute("data-active", "");
    const chip = sec.querySelector(`.lab-ev-btn[data-ev="${next.dataset.ev}"]`);
    const rail = chip?.closest("ol");
    if (rail && rail.scrollWidth > rail.clientWidth) {
      rail.scrollTo({ left: chip.offsetLeft - (rail.clientWidth - chip.offsetWidth) / 2, behavior: instant || reduce ? "auto" : "smooth" });
    }
    activate(next);
    if (!instant) history.replaceState(null, "", "#" + sec.dataset.sys + "/" + next.dataset.ev);

    const fig = next.querySelector(".lab-view");
    const props = next.querySelector(".lab-props");
    if (instant || reduce || !prev) {
      if (prev) prev.removeAttribute("data-active");
      return;
    }
    prev.setAttribute("data-leaving", "");
    gsap.fromTo(fig, { clipPath: "inset(0 100% 0 0)" }, {
      clipPath: "inset(0 0% 0 0)",
      duration: 0.55,
      ease: "expo.out",
      onComplete: () => {
        prev.removeAttribute("data-active");
        prev.removeAttribute("data-leaving");
        gsap.set(fig, { clearProps: "clipPath" });
      },
    });
    gsap.fromTo(props.children, { autoAlpha: 0.2, y: 6 }, { autoAlpha: 1, y: 0, duration: 0.4, stagger: 0.03, ease: "power2.out" });
  }

  const fromHash = () => {
    const [hSys, hEv] = location.hash.slice(1).split("/");
    showSystem(hSys || sections[0]?.dataset.sys, hEv);
  };
  window.addEventListener("hashchange", fromHash);
  fromHash();
}

const built = new WeakSet();
const stoppers = new Map();

function activate(art) {
  const fig = art.querySelector(".lab-view");
  for (const [f, stop] of stoppers) {
    if (f !== fig) { stop(); stoppers.delete(f); }
  }
  const type = fig.dataset.type;
  if (type === "video") {
    const v = fig.querySelector("video");
    if (v.preload === "none") v.preload = "auto";
    v.play().catch(() => {});
    return;
  }
  if (type === "diagram") {
    requestAnimationFrame(() => {
      const draw = DIAGRAMS[fig.dataset.diagram];
      if (draw) stoppers.set(fig, draw(fig.querySelector("canvas"), fig));
    });
    return;
  }
  if (!built.has(fig)) {
    built.add(fig);
    if (type === "toggle") buildToggle(fig);
    if (type === "scrub") buildScrub(fig);
    if (type === "split") buildSplit(fig);
  }
  playVideos(fig);
}

function playVideos(fig) {
  const vids = [...fig.querySelectorAll("video.lab-media")];
  if (!vids.length) return;
  const visible = fig.dataset.type === "toggle" ? vids.filter((v) => v.classList.contains("is-on")) : vids;
  visible.forEach((v) => {
    if (v.preload === "none") v.preload = "auto";
    v.play().catch(() => {});
  });
  if (visible.length < 2) return;
  let alive = true;
  const lead = visible[0];
  const sync = () => {
    if (!alive) return;
    for (const v of visible.slice(1)) {
      if (Math.abs(v.currentTime - lead.currentTime) > 0.05) v.currentTime = lead.currentTime;
    }
    requestAnimationFrame(sync);
  };
  requestAnimationFrame(sync);
  stoppers.set(fig, () => (alive = false));
}

function controlBar(fig) {
  const bar = document.createElement("div");
  bar.className = "lab-controls";
  fig.appendChild(bar);
  return bar;
}

function segButtons(bar, labels, onPick, label) {
  const lead = document.createElement("span");
  lead.textContent = label;
  const seg = document.createElement("div");
  seg.className = "lab-seg";
  seg.setAttribute("role", "group");
  seg.setAttribute("aria-label", label);
  const btns = labels.map((l, i) => {
    const b = document.createElement("button");
    b.type = "button";
    b.textContent = l;
    b.setAttribute("aria-pressed", i === 0);
    b.addEventListener("click", () => {
      btns.forEach((x) => x.setAttribute("aria-pressed", x === b));
      onPick(i);
    });
    seg.appendChild(b);
    return b;
  });
  bar.append(lead, seg);
}

function buildToggle(fig) {
  const items = [...fig.querySelectorAll(".lab-media")];
  items.forEach((m, i) => m.classList.toggle("is-on", i === 0));
  segButtons(controlBar(fig), items.map((m) => m.dataset.label), (k) => {
    const from = items.find((m) => m.classList.contains("is-on"));
    const to = items[k];
    if (to.tagName === "VIDEO") {
      if (to.preload === "none") to.preload = "auto";
      if (from && from.tagName === "VIDEO") to.currentTime = from.currentTime;
      to.play().catch(() => {});
    }
    items.forEach((m, i) => {
      m.classList.toggle("is-on", i === k);
      if (i !== k && m.tagName === "VIDEO") m.pause();
    });
  }, fig.dataset.control || "view");
}

function buildScrub(fig) {
  const imgs = [...fig.querySelectorAll("img.lab-media")];
  const ts = imgs.map((im) => parseFloat(im.dataset.t));
  imgs.forEach((im) => im.loading = "eager");
  const bar = controlBar(fig);
  const max = ts[ts.length - 1];
  bar.innerHTML = `<label class="lab-scrub"><span>${fig.dataset.control || "time"}</span><input type="range" min="0" max="${max}" step="0.01" value="0"><output>0.0 s</output></label>`;
  const inp = bar.querySelector("input");
  const out = bar.querySelector("output");
  const set = (v) => {
    out.textContent = v.toFixed(1) + " s";
    let j = 0;
    while (j < ts.length - 1 && v >= ts[j + 1]) j++;
    const n = Math.min(j + 1, ts.length - 1);
    const f = n === j ? 0 : (v - ts[j]) / (ts[n] - ts[j]);
    imgs.forEach((im, i) => (im.style.opacity = i === j ? 1 : i === n ? f : 0));
  };
  inp.addEventListener("input", () => set(parseFloat(inp.value)));
  set(0);
}

function buildSplit(fig) {
  const [a, b] = fig.querySelectorAll(".lab-media");
  if (a.tagName === "IMG") a.loading = b.loading = "eager";
  fig.classList.add("is-split");
  const handle = document.createElement("div");
  handle.className = "lab-split-handle";
  handle.tabIndex = 0;
  handle.setAttribute("role", "slider");
  handle.setAttribute("aria-label", "Divider between before and after");
  handle.setAttribute("aria-valuemin", "0");
  handle.setAttribute("aria-valuemax", "100");
  const tagA = document.createElement("span");
  const tagB = document.createElement("span");
  tagA.className = tagB.className = "lab-split-tag";
  tagA.textContent = a.dataset.label;
  tagB.textContent = b.dataset.label;
  fig.append(handle, tagA, tagB);
  let p = 0.5;
  const set = (v) => {
    p = Math.max(0.02, Math.min(0.98, v));
    a.style.clipPath = `inset(0 ${100 - p * 100}% 0 0)`;
    handle.style.left = p * 100 + "%";
    tagA.style.left = `calc(${p * 100}% - 0.8rem)`;
    tagB.style.left = `calc(${p * 100}% + 0.8rem)`;
    handle.setAttribute("aria-valuenow", Math.round(p * 100));
  };
  set(0.5);
  let drag = false;
  const move = (ev) => {
    const r = fig.getBoundingClientRect();
    set((ev.clientX - r.left) / r.width);
  };
  fig.addEventListener("pointerdown", (ev) => {
    if (ev.target.closest(".lab-controls")) return;
    drag = true;
    fig.setPointerCapture(ev.pointerId);
    move(ev);
  });
  fig.addEventListener("pointermove", (ev) => drag && move(ev));
  fig.addEventListener("pointerup", () => (drag = false));
  handle.addEventListener("keydown", (ev) => {
    const d = { ArrowLeft: -0.05, ArrowRight: 0.05 }[ev.key];
    if (d) { ev.preventDefault(); set(p + d); }
  });
}

function fit(c) {
  const r = c.getBoundingClientRect();
  const d = Math.min(2, window.devicePixelRatio || 1);
  c.width = Math.round(r.width * d);
  c.height = Math.round(r.height * d);
  const g = c.getContext("2d");
  g.setTransform(d, 0, 0, d, 0, 0);
  return { g, W: r.width, H: r.height };
}

const glass = (a) => `rgba(${C.glass},${a})`;
const mono = (px) => `${px}px Inconsolata, monospace`;

const DIAGRAMS = {
  blade(c, fig) {
    const { g, W, H } = fit(c);
    let alive = true;
    const t0 = performance.now();
    let bar = fig.querySelector(".lab-controls");
    if (!bar) {
      bar = controlBar(fig);
      segButtons(bar, ["near · 15", "far · 7"], (k) => { fig.dataset.mode = k ? 7 : 15; if (reduce) frame(); }, "blade");
    }
    const bez = (p0, p1, p2, t) => {
      const u = 1 - t;
      return [u * u * p0[0] + 2 * u * t * p1[0] + t * t * p2[0], u * u * p0[1] + 2 * u * t * p1[1] + t * t * p2[1]];
    };
    const frame = () => {
      if (!alive) return;
      const time = (performance.now() - t0) / 1000;
      const sway = reduce ? 0.3 : 0.3 + Math.sin(time * 1.3) * 0.22;
      g.fillStyle = C.void;
      g.fillRect(0, 0, W, H);
      const narrow = W < 520;
      const base = [W * 0.5, H * (narrow ? 0.7 : 0.8)], hgt = H * (narrow ? 0.5 : 0.62);
      const p0 = base, p1 = [base[0], base[1] - hgt * 0.55], p2 = [base[0] + hgt * sway, base[1] - hgt * (1 - sway * 0.35)];
      const segs = ((+fig.dataset.mode || 15) - 1) / 2;
      const width = W * 0.07;
      const L = [], R = [];
      for (let i = 0; i < segs; i++) {
        const t = i / segs, p = bez(p0, p1, p2, t), q = bez(p0, p1, p2, t + 0.01);
        let nx = -(q[1] - p[1]), ny = q[0] - p[0];
        const nl = Math.hypot(nx, ny);
        nx /= nl; ny /= nl;
        const w = width * (1 - t) * 0.5;
        L.push([p[0] - nx * w, p[1] - ny * w]);
        R.push([p[0] + nx * w, p[1] + ny * w]);
      }
      g.lineWidth = 1;
      g.fillStyle = glass(0.1);
      g.beginPath();
      g.moveTo(L[0][0], L[0][1]);
      L.forEach((p) => g.lineTo(p[0], p[1]));
      g.lineTo(p2[0], p2[1]);
      for (let k = R.length - 1; k >= 0; k--) g.lineTo(R[k][0], R[k][1]);
      g.closePath();
      g.fill();
      g.strokeStyle = glass(0.55);
      for (let j = 0; j < L.length; j++) {
        const nL = L[j + 1] || p2, nR = R[j + 1] || p2;
        g.beginPath();
        g.moveTo(L[j][0], L[j][1]); g.lineTo(R[j][0], R[j][1]); g.lineTo(nL[0], nL[1]); g.lineTo(L[j][0], L[j][1]);
        g.moveTo(R[j][0], R[j][1]); g.lineTo(nR[0], nR[1]); g.lineTo(nL[0], nL[1]);
        g.stroke();
      }
      g.setLineDash([3, 5]);
      g.strokeStyle = "rgba(230,235,242,0.35)";
      g.beginPath(); g.moveTo(p0[0], p0[1]); g.lineTo(p1[0], p1[1]); g.lineTo(p2[0], p2[1]); g.stroke();
      g.setLineDash([]);
      const verts = [];
      L.forEach((p, i) => verts.push(p, R[i]));
      verts.push(p2);
      g.font = mono(11);
      verts.forEach((p, i) => {
        g.fillStyle = C.core;
        g.beginPath(); g.arc(p[0], p[1], 2.6, 0, Math.PI * 2); g.fill();
        g.fillStyle = C.dim;
        g.fillText(String(i), p[0] + (i % 2 ? 7 : -16), p[1] + 4);
      });
      [p0, p1, p2].forEach((p, i) => {
        g.strokeStyle = C.amber;
        g.beginPath(); g.arc(p[0], p[1], 5, 0, Math.PI * 2); g.stroke();
        g.fillStyle = C.dim;
        g.fillText("p" + i, p[0] + 9, p[1] - 8);
      });
      g.font = mono(12);
      if (W > 520) g.fillText("SV_VertexID → t along the curve, side by parity", 14, 62);
      if (!reduce) requestAnimationFrame(frame);
    };
    frame();
    return () => (alive = false);
  },

  sdf(c, fig) {
    const { g, W, H } = fit(c);
    let k = 0.35;
    let bar = fig.querySelector(".lab-controls");
    const unit = Math.min(W / 10, H / 4.2);
    const cx = W / 2, by = H * (W > 520 ? 0.74 : 0.62);
    const spheres = [
      [-2.6, 0.55, 0.85], [-1.4, 0.75, 1.1], [0, 0.85, 1.25], [1.35, 0.7, 1.05], [2.5, 0.5, 0.8],
      [-0.8, 1.75, 0.9], [0.75, 1.85, 0.95], [0.05, 2.55, 0.6],
    ];
    const smin = (a, b, kk) => {
      if (kk <= 0) return Math.min(a, b);
      const h = Math.max(kk - Math.abs(a - b), 0) / kk;
      return Math.min(a, b) - h * h * kk * 0.25;
    };
    const field = (x, y) => {
      let d = 1e9;
      for (const [sx, sy, r] of spheres) d = smin(d, Math.hypot(x - sx, y - sy) - r, k);
      return Math.max(d, -y);
    };
    const draw = () => {
      g.fillStyle = C.void;
      g.fillRect(0, 0, W, H);
      const step = 3;
      for (let py = 0; py < H; py += step) {
        for (let px = 0; px < W; px += step) {
          const x = (px - cx) / unit, y = (by - py) / unit;
          const d = field(x, y);
          if (d < 0) {
            g.fillStyle = glass(0.16 + Math.min(-d, 1) * 0.22);
            g.fillRect(px, py, step, step);
          } else {
            const band = Math.abs(((d * 4) % 1) - 0.5);
            if (band > 0.47 && d < 2.2) {
              g.fillStyle = glass(0.22 * (1 - d / 2.2));
              g.fillRect(px, py, step, step);
            }
          }
        }
      }
      g.setLineDash([3, 5]);
      g.strokeStyle = "rgba(230,235,242,0.4)";
      for (const [sx, sy, r] of spheres) {
        g.beginPath(); g.arc(cx + sx * unit, by - sy * unit, r * unit, 0, Math.PI * 2); g.stroke();
      }
      g.strokeStyle = C.amber;
      g.beginPath(); g.moveTo(0, by); g.lineTo(W, by); g.stroke();
      g.setLineDash([]);
      g.font = mono(12);
      g.fillStyle = C.dim;
      g.fillText("flat base", 14, by - 8);
      g.fillText("contours: distance to the surface", 14, 62);
    };
    if (!bar) {
      bar = controlBar(fig);
      bar.innerHTML = `<label class="lab-scrub"><span>smooth min k</span><input type="range" min="0" max="1.2" step="0.01" value="${k}"><output>${k.toFixed(2)}</output></label>`;
    }
    const inp = bar.querySelector("input");
    const out = bar.querySelector("output");
    k = parseFloat(inp.value);
    const onInput = () => { k = parseFloat(inp.value); out.textContent = k.toFixed(2); draw(); };
    inp.addEventListener("input", onInput);
    draw();
    return () => inp.removeEventListener("input", onInput);
  },
};

if (root) init();
