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

const activeOf = (act) => act.querySelector(`.act-stage [data-b="${body.dataset.branch}"]`);

// ── Sample business switch ──────────────────────────────────────────
function setBranch(id) {
  if (body.dataset.branch === id) return;
  body.dataset.branch = id;
  document.querySelectorAll("[data-set-branch]").forEach((b) =>
    b.setAttribute("aria-pressed", String(b.dataset.setBranch === id)));
  document.querySelectorAll(".act").forEach((act) => {
    const state = Number(act.dataset.state);
    act.dataset.state = "";
    applyState(act, state, false);
  });
  ScrollTrigger.refresh();
}
document.querySelectorAll("[data-set-branch]").forEach((b) =>
  b.addEventListener("click", () => setBranch(b.dataset.setBranch)));

// ── Story acts: each step sets the state of its act's stage ─────────
let flip;
function groupInbox(act, grouped, animate) {
  const ui = activeOf(act);
  if (!ui || ui.classList.contains("is-grouped") === grouped) return;
  if (flip) { flip.progress(1).kill(); flip = null; }
  if (!animate || reduced.matches || narrow.matches) {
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

function countUp(act) {
  const ui = activeOf(act);
  if (!ui) return;
  ui.querySelectorAll(".stat-n").forEach((el, i) => {
    const end = Number(el.dataset.n);
    if (reduced.matches) { el.textContent = end; return; }
    const o = { v: 0 };
    gsap.to(o, {
      v: end, duration: 1.2, delay: i * 0.12, ease: "power2.out",
      onUpdate: () => { el.textContent = Math.round(o.v); },
    });
  });
}

function applyState(act, n, animate = true) {
  if (Number(act.dataset.state) === n && act.dataset.state !== "") return;
  const prev = Number(act.dataset.state) || 0;
  act.dataset.state = n;
  act.querySelectorAll(".step").forEach((s) =>
    s.classList.toggle("is-active", Number(s.dataset.step) === n));

  if (act.dataset.act === "inbox") groupInbox(act, n >= 3, animate);
  if (act.dataset.act === "day" && n >= 1 && (prev === 0 || !animate)) countUp(act);
  if (act.dataset.act === "ask" && n >= 2 && prev < 2 && animate && !reduced.matches) {
    const lines = activeOf(act)?.querySelectorAll(".draft-text p");
    if (lines) gsap.fromTo(lines, { opacity: 0, y: 6 }, { opacity: 1, y: 0, duration: 0.5, stagger: 0.18, delay: 0.5, ease: "power2.out" });
  }
}

const mm = gsap.matchMedia();
mm.add({ wide: "(min-width: 921px)", small: "(max-width: 920px)" }, (ctx) => {
  const line = ctx.conditions.wide ? "55%" : "75%";
  document.querySelectorAll(".act").forEach((act) => {
    act.querySelectorAll(".step").forEach((step) => {
      const n = Number(step.dataset.step);
      ScrollTrigger.create({
        trigger: step,
        start: `top ${line}`,
        end: `bottom ${line}`,
        onToggle: (self) => { if (self.isActive) applyState(act, n); },
        onLeave: () => { if ((Number(act.dataset.state) || 0) < n) applyState(act, n); },
        onLeaveBack: () => { if (n === 1 && act.dataset.act !== "inbox") applyState(act, 0); },
      });
    });
  });
});

// The mails drop into the inbox the first time it comes into view.
if (!reduced.matches) {
  const inboxAct = document.querySelector(".act-inbox");
  ScrollTrigger.create({
    trigger: inboxAct,
    start: "top 80%",
    once: true,
    onEnter: () => {
      const ui = activeOf(inboxAct);
      gsap.from(ui.querySelectorAll(".mail"), {
        opacity: 0, y: -14, duration: 0.6, stagger: 0.07, ease: "power3.out", clearProps: "opacity,transform",
      });
    },
  });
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
