import { gsap } from "gsap";
import { Draggable } from "gsap/Draggable";
import { InertiaPlugin } from "gsap/InertiaPlugin";
import { ScrollToPlugin } from "gsap/ScrollToPlugin";

gsap.registerPlugin(Draggable, InertiaPlugin, ScrollToPlugin);

(function () {

  var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var fine = window.matchMedia("(pointer: fine)").matches;
  function d(t) { return reduce ? 0 : t; }

  // ── Hall of fame deck ──────────────────────────────────────────────
  var deck = document.querySelector(".st-deck");
  if (!deck) return;
  var cards = Array.prototype.slice.call(deck.querySelectorAll(".st-deck-card"));
  var now = document.querySelector(".st-hof-now");
  var order = cards.slice();
  var busy = false;
  var SHOWN = 5;

  function pose(depth) {
    var w = deck.clientWidth;
    // Hidden cards wait behind the last visible one, so they never widen the page.
    var k = Math.min(depth, SHOWN - 1);
    // On a phone the deck spans the screen, so the fan tightens to stay inside it.
    var narrow = w < 400;
    return {
      x: k * w * (narrow ? 0.04 : 0.085),
      y: k * -2,
      rotation: k * (narrow ? 1.8 : 2.8),
      scale: 1 - k * 0.045,
      zIndex: 50 - depth,
      "--sink": Math.min(k * 0.17, 0.75),
      autoAlpha: depth < SHOWN ? 1 : 0
    };
  }

  function layout(opts) {
    opts = opts || {};
    order.forEach(function (card, depth) {
      if (card === opts.skip) return;
      var p = pose(depth);
      gsap.set(card, { zIndex: p.zIndex });
      delete p.zIndex;
      // The card in the hand keeps following the pointer.
      if (drags && drags[cards.indexOf(card)].isPressed) { delete p.x; delete p.rotation; }
      gsap.to(card, Object.assign(p, {
        duration: d(opts.duration || 0.6),
        delay: opts.stagger ? d(depth * opts.stagger) : 0,
        ease: "expo.out",
        overwrite: "auto"
      }));
      card.classList.toggle("is-front", depth === 0);
    });
    drags.forEach(function (dr) { dr.enabled(dr.target === order[0]); });
    showInfo(order[0]);
  }

  var shownCard = order[0];
  function showInfo(card) {
    if (!card || card === shownCard) return;
    shownCard = card;
    now.querySelector('[data-f="rating"]').textContent = card.dataset.rating;
    now.querySelector('[data-f="title"]').textContent = card.dataset.title;
    now.querySelector('[data-f="meta"]').textContent = card.dataset.meta;
    now.querySelector('[data-f="by"]').innerHTML = card.dataset.by;
    gsap.fromTo(now.children, { autoAlpha: 0, y: 8 },
      { autoAlpha: 1, y: 0, duration: d(0.5), stagger: d(0.04), ease: "expo.out", overwrite: true });
  }

  // Sends the front card to the back. dir picks the side it leaves on.
  function next(dir) {
    if (busy || order.length < 2) return;
    busy = true;
    var card = order.shift();
    order.push(card);
    var w = card.offsetWidth;
    var side = dir < 0 ? 1 : -1;
    gsap.timeline({
      onComplete: function () {
        var p = pose(order.length - 1);
        gsap.set(card, { zIndex: 0, autoAlpha: 0, x: p.x, y: p.y, rotation: p.rotation, scale: p.scale, "--sink": p["--sink"] });
        layout({ duration: 0.5 });
        busy = false;
      }
    })
      .to(card, { x: side * w * 0.75, y: 14, rotation: side * 9, scale: 0.96, duration: d(0.34), ease: "power2.in", overwrite: "auto" }, 0)
      .to(card, { autoAlpha: 0, duration: d(0.34), ease: "none" }, 0);
    layout({ skip: card, duration: 0.55 });
  }

  function prev() {
    if (busy || order.length < 2) return;
    var card = order.pop();
    order.unshift(card);
    gsap.set(card, { zIndex: 60, x: -card.offsetWidth * 0.6, y: 14, rotation: -9, autoAlpha: 0, "--sink": 0, scale: 1 });
    layout({ duration: 0.6 });
  }

  var drags = cards.map(function (card) {
    // The whole deck is the handle, so a drag that starts on a card further
    // back still moves the front one.
    return Draggable.create(card, {
      trigger: deck,
      type: "x",
      allowNativeTouchScrolling: true,
      minimumMovement: 4,
      // A card grabbed while it is still flying in would otherwise have its
      // arrival tween and the drag both writing x, so the hand takes over.
      onPress: function () {
        gsap.killTweensOf(card, "x,rotation");
        this.update();
      },
      onDrag: function () { gsap.set(card, { rotation: this.x * 0.035 }); },
      onRelease: function () {
        if (Math.abs(this.x) > card.offsetWidth * 0.22) next(this.x > 0 ? -1 : 1);
        else gsap.to(card, { x: 0, rotation: 0, duration: d(0.5), ease: "expo.out" });
      }
    })[0];
  });

  document.querySelectorAll("[data-deck]").forEach(function (btn) {
    btn.addEventListener("click", function () { btn.dataset.deck === "1" ? next(1) : prev(); });
  });
  deck.addEventListener("keydown", function (e) {
    if (e.key === "ArrowRight") { e.preventDefault(); next(1); }
    if (e.key === "ArrowLeft") { e.preventDefault(); prev(); }
  });

  // The one entrance: the deck starts squared up and fans out.
  order.forEach(function (card, depth) {
    gsap.set(card, { zIndex: 50 - depth, x: 0, y: 0, rotation: 0, scale: 1, "--sink": depth ? 0.6 : 0, autoAlpha: depth < SHOWN ? 1 : 0 });
  });
  gsap.delayedCall(d(0.35), function () { layout({ duration: 1.1, stagger: 0.07 }); });
  window.addEventListener("resize", function () { layout({ duration: 0 }); });

  // ── Shelves ────────────────────────────────────────────────────────
  var FADE = 48;

  function setupRail(shelf) {
    var rail = shelf.querySelector(".st-rail");
    var btns = shelf.querySelectorAll(".st-nav");

    function step() {
      var c = rail.querySelector(".st-card:not([hidden])");
      return c ? c.offsetWidth + parseFloat(getComputedStyle(rail).columnGap || 16) : 1;
    }
    function max() { return rail.scrollWidth - rail.clientWidth; }
    function update() {
      var s = rail.scrollLeft, m = max();
      rail.style.setProperty("--fade-l", (s > 2 ? FADE : 0) + "px");
      rail.style.setProperty("--fade-r", (s < m - 2 ? FADE : 0) + "px");
      btns[0].disabled = s <= 2;
      btns[1].disabled = s >= m - 2;
    }
    function page(dir) {
      var st = step();
      var n = Math.max(1, Math.floor((rail.clientWidth + 1) / st) - 1);
      var target = Math.round((rail.scrollLeft + dir * n * st) / st) * st;
      gsap.to(rail, { scrollTo: { x: Math.max(0, Math.min(max(), target)) }, duration: d(0.75), ease: "power3.out", overwrite: true });
    }

    btns.forEach(function (b) { b.addEventListener("click", function () { page(+b.dataset.dir); }); });
    rail.addEventListener("scroll", update, { passive: true });
    rail.addEventListener("keydown", function (e) {
      if (e.key === "ArrowRight") { e.preventDefault(); page(1); }
      if (e.key === "ArrowLeft") { e.preventDefault(); page(-1); }
    });

    // Mouse drag with momentum. Touch keeps native scrolling and snap.
    if (fine) {
      var proxy = document.createElement("div");
      Draggable.create(proxy, {
        trigger: rail,
        type: "x",
        inertia: true,
        edgeResistance: 0.9,
        minimumMovement: 6,
        bounds: { minX: 0, maxX: 0 },
        snap: function (v) { var st = step(); return Math.round(v / st) * st; },
        onPress: function () {
          gsap.killTweensOf(rail);
          this.applyBounds({ minX: -max(), maxX: 0 });
          gsap.set(proxy, { x: -rail.scrollLeft });
          this.update();
        },
        onDragStart: function () { rail.classList.add("is-dragging"); },
        onDrag: function () { rail.scrollLeft = -this.x; },
        onThrowUpdate: function () { rail.scrollLeft = -this.x; },
        onRelease: function () { rail.classList.remove("is-dragging"); }
      });
    }

    update();
    return { rail: rail, update: update };
  }

  var shelves = Array.prototype.slice.call(document.querySelectorAll(".st-shelf")).map(function (s) {
    var r = setupRail(s);
    r.shelf = s;
    return r;
  });
  window.addEventListener("resize", function () { shelves.forEach(function (s) { s.update(); }); });

  // ── Filter ─────────────────────────────────────────────────────────
  var fbtns = document.querySelectorAll(".st-filters .filter-btn");
  fbtns.forEach(function (btn) {
    btn.addEventListener("click", function () {
      fbtns.forEach(function (b) { b.classList.toggle("active", b === btn); });
      var f = btn.dataset.filter;
      function keep(el) { return f === "all" || el.dataset.type === f; }

      shelves.forEach(function (s) {
        var shown = 0;
        s.shelf.querySelectorAll(".st-card").forEach(function (c) { c.hidden = !keep(c); if (!c.hidden) shown++; });
        s.shelf.querySelector(".st-shelf-n").textContent = shown;
        s.shelf.hidden = shown === 0;
        s.rail.scrollLeft = 0;
        s.update();
      });

      cards.forEach(function (c) { c.hidden = !keep(c); c.classList.remove("is-front"); });
      order = cards.filter(function (c) { return !c.hidden; });
      document.querySelector("[data-hof-count]").textContent = order.length;
      document.querySelector(".st-hof").hidden = order.length === 0;
      shownCard = null;
      order.forEach(function (c) { gsap.set(c, { x: 0, rotation: 0 }); });
      layout({ duration: 0.8, stagger: 0.05 });
    });
  });
})();
