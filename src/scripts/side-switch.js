// The chip between the portfolio and /ai/: before leaving, the page fades into
// the base colour of the other side, so the dark and the light page meet in one
// colour instead of cutting. The veil's colour comes from each page's CSS.

const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");

document.querySelectorAll("[data-side-switch]").forEach((link) => {
  link.addEventListener("click", (e) => {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    if (reduced.matches) return;
    e.preventDefault();
    if (document.querySelector(".side-veil")) return;

    const veil = document.createElement("div");
    veil.className = "side-veil";
    veil.setAttribute("aria-hidden", "true");
    document.body.append(veil);
    veil.getBoundingClientRect();
    veil.classList.add("is-on");

    let gone = false;
    const go = () => { if (!gone) { gone = true; window.location.href = link.href; } };
    veil.addEventListener("transitionend", go, { once: true });
    setTimeout(go, 450);
  });
});

// Back from the other side through the bfcache: the old page still wears the veil.
window.addEventListener("pageshow", (e) => {
  if (e.persisted) document.querySelectorAll(".side-veil").forEach((v) => v.remove());
});
