import "./side-switch.js";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { Flip } from "gsap/Flip";
import "./ki-hero.js";

gsap.registerPlugin(ScrollTrigger, Flip);

const body = document.body;
const head = document.querySelector(".k-head");
const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
const narrow = window.matchMedia("(max-width: 920px)");

const acts = [...document.querySelectorAll(".act")];
const stations = [...document.querySelectorAll("[data-go]")];
const fills = stations.map((b) => b.querySelector(".fill i"));
const playBtn = document.querySelector(".play");
const player = document.querySelector(".player");
const activeOf = (act) => act.querySelector(`.act-stage [data-b="${body.dataset.branch}"]`);

// ── Player state ────────────────────────────────────────────────────
let current = 0;
let tl = null;
let started = false;
let finished = false;
let userPaused = false;
let inView = false;
let flip = null;
const fx = [];

// ── Sample business switch ──────────────────────────────────────────
function setBranch(id) {
  if (body.dataset.branch === id) return;
  body.dataset.branch = id;
  document.querySelectorAll("[data-set-branch]").forEach((b) =>
    b.setAttribute("aria-pressed", String(b.dataset.setBranch === id)));
  if (started) goTo(current);
  else resetAct(acts[current]);
  ScrollTrigger.refresh();
}
document.querySelectorAll("[data-set-branch]").forEach((b) =>
  b.addEventListener("click", () => setBranch(b.dataset.setBranch)));

// ── Stage effects that CSS can't do alone ───────────────────────────
function groupInbox(act, grouped, animate) {
  const ui = activeOf(act);
  if (!ui || ui.classList.contains("is-grouped") === grouped) return;
  if (flip) { flip.progress(1).kill(); flip = null; }
  if (!animate || narrow.matches) {
    ui.classList.toggle("is-grouped", grouped);
    return;
  }
  const targets = ui.querySelectorAll(".mail, .group-head, .more");
  const state = Flip.getState(targets);
  ui.classList.toggle("is-grouped", grouped);
  flip = Flip.from(state, {
    duration: 0.9,
    ease: "power3.inOut",
    stagger: 0.025,
    onEnter: (els) => gsap.fromTo(els, { opacity: 0 }, { opacity: 1, duration: 0.5, delay: 0.45 }),
    onLeave: (els) => gsap.fromTo(els, { opacity: 1 }, { opacity: 0, duration: 0.2 }),
    onComplete: () => gsap.set(targets, { clearProps: "opacity" }),
  });
}

function countUp(act, animate) {
  activeOf(act)?.querySelectorAll(".stat-n").forEach((el, i) => {
    const end = Number(el.dataset.n);
    if (!animate) { el.textContent = end; return; }
    const o = { v: 0 };
    fx.push(gsap.to(o, {
      v: end, duration: 1.2, delay: i * 0.12, ease: "power2.out",
      onUpdate: () => { el.textContent = Math.round(o.v); },
    }));
  });
}

function setStep(act, n) {
  act.querySelectorAll(".step").forEach((s) => s.classList.toggle("is-active", Number(s.dataset.step) === n));
}

function applyState(act, n) {
  const prev = Number(act.dataset.state) || 0;
  const motion = !reduced.matches;
  act.dataset.state = n;
  setStep(act, Math.max(n, 1));
  const ui = activeOf(act);
  if (!ui) return;
  if (act.dataset.act === "inbox") {
    if (n === 1 && prev === 0 && motion) {
      fx.push(gsap.fromTo(ui.querySelectorAll(".mail"), { opacity: 0, y: -14 },
        { opacity: 1, y: 0, duration: 0.6, stagger: 0.07, ease: "power3.out", clearProps: "opacity,transform" }));
    }
    groupInbox(act, n >= 3, motion);
  }
  if (act.dataset.act === "day" && n >= 1 && prev === 0) countUp(act, motion);
  if (act.dataset.act === "ask" && n >= 2 && prev < 2 && motion) {
    fx.push(gsap.fromTo(ui.querySelectorAll(".draft-text p"), { opacity: 0, y: 6 },
      { opacity: 1, y: 0, duration: 0.5, stagger: 0.18, delay: 0.5, ease: "power2.out" }));
  }
}

// Back to the start of a station without playing its transitions backwards.
function resetAct(act) {
  fx.splice(0).forEach((t) => t.progress(1).kill());
  if (flip) { flip.progress(1).kill(); flip = null; }
  act.classList.add("is-resetting");
  act.dataset.state = 0;
  const ui = activeOf(act);
  ui?.classList.remove("is-grouped");
  if (ui && act.dataset.act === "inbox" && !reduced.matches) gsap.set(ui.querySelectorAll(".mail"), { opacity: 0 });
  void document.body.offsetHeight;
  act.classList.remove("is-resetting");
}

// The stage keeps the height of the tallest card in its end state, so a card that grows never moves the page.
function measureStage() {
  if (flip) { flip.progress(1).kill(); flip = null; }
  let max = 0;
  acts.forEach((act) => {
    const ui = activeOf(act);
    if (!ui) return;
    const state = act.dataset.state;
    const grouped = ui.classList.contains("is-grouped");
    act.classList.add("is-resetting");
    act.dataset.state = act.querySelectorAll(".step").length;
    ui.classList.remove("is-grouped");
    max = Math.max(max, ui.offsetHeight);
    act.dataset.state = state;
    ui.classList.toggle("is-grouped", grouped);
    void ui.offsetHeight;
    act.classList.remove("is-resetting");
  });
  player.style.setProperty("--stage-h", `${max}px`);
}

function swapStage(from, to) {
  const out = acts[from].querySelector(".act-stage");
  const inn = acts[to].querySelector(".act-stage");
  acts.forEach((a, j) => { a.classList.toggle("is-current", j === to); if (j !== to) setStep(a, 0); });
  if (reduced.matches) {
    gsap.set(out, { autoAlpha: 0, overwrite: true });
    gsap.set(inn, { autoAlpha: 1, overwrite: true });
    return;
  }
  if (from !== to) gsap.to(out, { autoAlpha: 0, y: -10, filter: "blur(6px)", duration: 0.3, ease: "power2.in", overwrite: true });
  gsap.fromTo(inn, { autoAlpha: 0, y: 16, filter: "blur(6px)" }, {
    autoAlpha: 1, y: 0, filter: "blur(0px)", duration: 0.7, ease: "expo.out",
    delay: from !== to ? 0.2 : 0.05, overwrite: true, clearProps: "transform,filter",
  });
}

// ── Playback: one short timeline per station ────────────────────────
const textOf = (step) => [...step.children]
  .filter((el) => !el.dataset.b || el.dataset.b === body.dataset.branch)
  .reduce((n, el) => n + el.textContent.trim().length, 0);
const readTime = (step) => gsap.utils.clamp(2.3, 5.5, 0.9 + textOf(step) * 0.035);
const extra = { inbox: [0, 0.6, 0, 0.8], doc: [0, 0.8, 0], ask: [0, 0, 1.2, 0], day: [0, 2] };

function goTo(i) {
  tl?.kill();
  const from = current;
  current = i;
  started = true;
  finished = false;
  stations.forEach((b, j) => (j === i ? b.setAttribute("aria-current", "step") : b.removeAttribute("aria-current")));
  fills.forEach((f, j) => gsap.set(f, { scaleX: j < i ? 1 : 0 }));

  const act = acts[i];
  swapStage(from, i);
  resetAct(act);
  if (reduced.matches) {
    tl = null;
    gsap.set(fills[i], { scaleX: 1 });
    applyState(act, act.querySelectorAll(".step").length);
    return;
  }
  setStep(act, 1);

  tl = gsap.timeline({ paused: true, onComplete: () => (i < acts.length - 1 ? goTo(i + 1) : finish()) });
  let t = 0.35;
  act.querySelectorAll(".step").forEach((step, k) => {
    tl.call(applyState, [act, k + 1], t);
    t += readTime(step) + (extra[act.dataset.act][k + 1] || 0);
  });
  tl.fromTo(fills[i], { scaleX: 0 }, { scaleX: 1, duration: t, ease: "none" }, 0);
  sync();
}

function finish() {
  finished = true;
  sync();
}

function sync() {
  const playing = started && !finished && !userPaused && inView;
  tl?.paused(!playing);
  const mode = finished ? "replay" : (!started || userPaused) ? "play" : "pause";
  playBtn.dataset.mode = mode;
  playBtn.setAttribute("aria-label", { play: "Abspielen", pause: "Pause", replay: "Nochmal abspielen" }[mode]);
}

playBtn.addEventListener("click", () => {
  if (!started || finished) { userPaused = false; goTo(finished ? 0 : current); return; }
  userPaused = !userPaused;
  sync();
});
stations.forEach((b, i) => b.addEventListener("click", () => { userPaused = false; goTo(i); }));

resetAct(acts[0]);
measureStage();
ScrollTrigger.addEventListener("refreshInit", measureStage);
if (reduced.matches) goTo(0);
ScrollTrigger.create({
  trigger: ".player",
  start: "top 75%",
  end: "bottom 15%",
  onToggle: (self) => {
    inView = self.isActive;
    if (inView && !started && !reduced.matches) goTo(0);
    else sync();
  },
});

if (!reduced.matches) {
  gsap.from(".refs > ul > li", { opacity: 0, x: 16, duration: 0.7, stagger: 0.09, ease: "power3.out", delay: 0.2, clearProps: "opacity,transform" });
  ScrollTrigger.batch(".offer-steps li", {
    start: "top 85%",
    once: true,
    onEnter: (els) => gsap.from(els, { opacity: 0, y: 18, duration: 0.7, stagger: 0.12, ease: "power3.out", clearProps: "opacity,transform" }),
  });
}

// ── Header: border once scrolled, switch once the hero is gone ─────
ScrollTrigger.create({
  start: 8,
  end: "max",
  onToggle: (self) => head.classList.toggle("is-scrolled", self.isActive),
});
ScrollTrigger.create({
  trigger: ".story-head",
  start: "bottom top+=64",
  endTrigger: ".bridge",
  end: "top top",
  onToggle: (self) => head.classList.toggle("show-switch", self.isActive && !narrow.matches),
});

document.fonts?.ready.then(() => ScrollTrigger.refresh());
