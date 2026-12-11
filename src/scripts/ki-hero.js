// KI hero: a WebGL2 dot field behind the page top and an agent network whose
// pulses bring up small cards from the story. Without WebGL2 the CSS
// background on .hero-bg stays; with reduced motion one still frame is drawn.

const hero = document.querySelector(".hero");
const slot = document.querySelector(".hero-net");
const bg = document.querySelector(".hero-bg");
const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
const fine = matchMedia("(pointer: fine)").matches;

const VS = `#version 300 es
void main() {
  vec2 p = vec2(gl_VertexID == 1 ? 3.0 : -1.0, gl_VertexID == 2 ? 3.0 : -1.0);
  gl_Position = vec4(p, 0.0, 1.0);
}`;

const FS = `#version 300 es
precision highp float;
out vec4 outColor;
uniform vec2 uRes;
uniform float uTime;
uniform float uDpr;
uniform vec2 uMouse;
uniform vec2 uMousePx;
uniform vec2 uCore;
const vec3 BG = vec3(0.957, 0.965, 0.969);
const vec3 INK = vec3(0.082, 0.098, 0.118);
const vec3 AMBER = vec3(1.0, 0.659, 0.2);
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
float fbm(vec2 p) {
  float s = 0.0, a = 0.5;
  for (int i = 0; i < 5; i++) { s += a * noise(p); p *= 2.03; a *= 0.5; }
  return s;
}
void main() {
  vec2 p = gl_FragCoord.xy;
  // Dots on a 26px grid, swelling under the cursor, calm around the network.
  float cell = 26.0 * uDpr;
  vec2 id = floor(p / cell);
  vec2 g = mod(p, cell) - cell * 0.5;
  float wave = 0.5 + 0.5 * sin(id.x * 0.32 + uTime * 0.7) * sin(id.y * 0.27 - uTime * 0.5);
  float dm = length(p - uMousePx);
  float lens = exp(-dm * dm / (2.0 * pow(170.0 * uDpr, 2.0)));
  float dc = length(p - uCore);
  float core = exp(-dc * dc / (2.0 * pow(240.0 * uDpr, 2.0)));
  float r = uDpr * (0.75 + 0.55 * wave + 1.4 * lens);
  float dotMask = smoothstep(r + 0.8 * uDpr, r - 0.4 * uDpr, length(g));
  vec3 c = mix(vec3(0.985, 0.988, 0.99), BG, mix(1.0, 0.6, smoothstep(0.0, 1.0, p.y / uRes.y)));
  c = mix(c, vec3(1.0, 0.9, 0.76), core * 0.55);
  vec3 dotC = mix(INK, AMBER * 0.9, clamp(core * 1.2 + lens * 0.6, 0.0, 1.0));
  c = mix(c, dotC, dotMask * (0.085 + 0.17 * lens + 0.3 * core) * (1.0 - 0.7 * core));
  // Slow warm and cool clouds as a tint over everything.
  vec2 uv = p / uRes;
  vec2 a = vec2(uRes.x / uRes.y, 1.0);
  float t = uTime * 0.05;
  vec2 q = vec2(fbm(uv * a * 1.6 + t), fbm(uv * a * 1.6 + vec2(5.2, 1.3) - t));
  float n = fbm(uv * a * 1.8 + q * 1.7 + t * 0.6 + uMouse * 0.08);
  vec3 tint = BG;
  tint = mix(tint, vec3(1.0, 0.88, 0.72), smoothstep(0.42, 0.78, n) * smoothstep(0.15, 0.9, uv.x));
  tint = mix(tint, vec3(0.8, 0.86, 0.97), smoothstep(0.5, 0.82, q.y) * 0.75 * (1.0 - uv.x * 0.6));
  tint = mix(tint, vec3(0.99), smoothstep(0.7, 0.95, q.x) * 0.5);
  c *= clamp(tint / BG, 0.85, 1.05);
  c += (hash(p + fract(uTime) * 91.0) - 0.5) * 0.018;
  outColor = vec4(c, 1.0);
}`;

const SVG_NS = "http://www.w3.org/2000/svg";
const icon = (id) => `<svg aria-hidden="true"><use href="#${id}"/></svg>`;

const ACTS = [
  { icon: "i-mail", side: "above", phrase: "Agent sortiert den Posteingang",
    html: `<span class="fi">${icon("i-mail")}</span><span><b>Neue Rechnung</b><small>vor 2 Min.</small></span><span class="chip">Buchhaltung</span>` },
  { icon: "i-doc", side: "below", phrase: "Agent prüft eine Rechnung",
    html: `<span class="fi">${icon("i-doc")}</span><span><b>Pos. 3 · Versand</b><small>gegen Vertrag geprüft</small></span><span class="chip warn">weicht ab</span>` },
  { icon: "i-chat", side: "below", phrase: "Agent schreibt einen Entwurf",
    html: `<span class="fi">${icon("i-chat")}</span><span><b>Antwort-Entwurf</b><small>aus 3 Programmen</small></span><span class="go">Erst prüfen</span>` },
  { icon: "i-cal", side: "above", phrase: "Agent trägt einen Termin ein",
    html: `<span class="fi">${icon("i-cal")}</span><span><b>Rückruf eingetragen</b><small>Do, 10:00</small></span><span class="chip">erledigt</span>` },
];
// Ring positions as signs of (dx, dy): mail top left, invoice bottom right, draft bottom left, calendar top right.
const RING = [[-1, -1], [1, 1], [-1, 1], [1, -1]];
const STEP = 2.6;

const svg = document.createElementNS(SVG_NS, "svg");
svg.setAttribute("class", "net-svg");
slot.appendChild(svg);

function makeNode(id, far) {
  const el = document.createElement("div");
  el.className = "net-node" + (far ? " far" : "");
  el.innerHTML = icon(id);
  slot.appendChild(el);
  const wire = document.createElementNS(SVG_NS, "path");
  wire.setAttribute("class", "net-wire" + (far ? " far" : ""));
  const pulse = document.createElementNS(SVG_NS, "path");
  pulse.setAttribute("class", "net-pulse");
  svg.append(wire, pulse);
  return { el, wire, pulse, far, x: 0, y: 0, len: 0 };
}

const nodes = ACTS.map((a) => {
  const n = makeNode(a.icon, false);
  n.card = document.createElement("div");
  n.card.className = "net-card";
  n.card.innerHTML = a.html;
  slot.appendChild(n.card);
  return Object.assign(n, a);
});
const far = [makeNode("i-users", true), makeNode("i-app", true)];

const coreEl = document.createElement("div");
coreEl.className = "net-core";
coreEl.innerHTML = `<span class="net-orbit"><i></i></span>${icon("i-brain")}`;
slot.appendChild(coreEl);

const status = document.createElement("div");
status.className = "net-status";
status.innerHTML = "<i></i><span></span>";
slot.appendChild(status);
const statusText = status.querySelector("span");

// ── Layout, in slot coordinates ──
let W = 0, slotX = 0, slotY = 0, narrow = false, single = false, statusY = 0;
const core = { x: 0, y: 0 };

function wire(n) {
  const rc = 45, rn = n.far ? 24 : 29;
  let d;
  if (Math.abs(n.x - core.x) > 1) {
    const sg = Math.sign(n.x - core.x), sx = core.x + sg * rc, ex = n.x - sg * rn, mx = (sx + ex) / 2;
    d = `M${sx},${core.y} C${mx},${core.y} ${mx},${n.y} ${ex},${n.y}`;
  } else {
    const sg = Math.sign(n.y - core.y);
    d = `M${n.x},${core.y + sg * rc} L${n.x},${n.y - sg * rn}`;
  }
  n.wire.setAttribute("d", d);
  n.pulse.setAttribute("d", d);
  n.len = n.pulse.getTotalLength();
  n.pulse.style.strokeDasharray = `30 ${n.len + 60}`;
}

function place(n, x, y) {
  n.x = x; n.y = y;
  n.el.style.left = x + "px";
  n.el.style.top = y + "px";
  wire(n);
}

function layout() {
  W = innerWidth;
  narrow = W <= 920;
  const r = slot.getBoundingClientRect();
  slotX = r.left; slotY = r.top + scrollY;
  core.x = r.width / 2;
  core.y = r.height / 2;
  const dx = narrow ? Math.min(150, r.width / 2 - 37) : Math.min(200, r.width / 2 - 40);
  const dy = narrow ? 110 : Math.min(175, r.height / 2 - 120);
  nodes.forEach((n, i) => {
    place(n, core.x + RING[i][0] * dx, core.y + RING[i][1] * dy);
    const cw = n.card.offsetWidth, ch = n.card.offsetHeight;
    n.cx = Math.max(12 - slotX, Math.min(W - slotX - cw - 12, n.x - cw / 2));
    n.cy = n.side === "above" ? n.y - 53 - ch : n.y + 53;
  });
  // Cards on one row must not touch; where they would, only the newest one shows.
  const apart = (a, b) => a.cx + a.card.offsetWidth + 16 <= b.cx || b.cx + b.card.offsetWidth + 16 <= a.cx;
  single = narrow || !apart(nodes[0], nodes[3]) || !apart(nodes[2], nodes[1]);
  place(far[0], core.x, core.y - dy * 0.55);
  place(far[1], core.x, core.y + dy + 30);
  coreEl.style.left = core.x + "px";
  coreEl.style.top = core.y + "px";
  statusY = core.y + 64;

  const height = Math.round(hero.getBoundingClientRect().bottom + scrollY + 40);
  bg.style.height = height + "px";
  if (gl) {
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(height * dpr);
  }
}

// ── WebGL ──
const canvas = bg.querySelector("canvas");
const dpr = Math.min(devicePixelRatio || 1, 1.5);
let gl = canvas.getContext("webgl2", { antialias: false, alpha: false, powerPreference: "low-power" });
const U = {};
if (gl) {
  try {
    const prog = gl.createProgram();
    for (const [type, src] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, FS]]) {
      const sh = gl.createShader(type);
      gl.shaderSource(sh, src);
      gl.compileShader(sh);
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(sh));
      gl.attachShader(prog, sh);
    }
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
    gl.useProgram(prog);
    for (const n of ["uRes", "uTime", "uDpr", "uMouse", "uMousePx", "uCore"]) U[n] = gl.getUniformLocation(prog, n);
    gl.bindVertexArray(gl.createVertexArray());
  } catch (e) {
    gl = null;
  }
}
if (!gl) bg.classList.add("no-gl");

// ── Frame ──
const mouse = { x: 0, y: 0, px: -9999, py: -9999 };
const sm = { x: 0, y: 0, px: -9999, py: -9999 };
if (fine && !reduced) {
  addEventListener("pointermove", (e) => {
    mouse.x = (e.clientX / innerWidth) * 2 - 1;
    mouse.y = -((e.clientY / innerHeight) * 2 - 1);
    mouse.px = e.clientX;
    mouse.py = e.clientY + scrollY;
  }, { passive: true });
}

let lastStep = -1;
function render(t) {
  sm.x += (mouse.x - sm.x) * 0.06;
  sm.y += (mouse.y - sm.y) * 0.06;
  sm.px += (mouse.px - sm.px) * 0.12;
  sm.py += (mouse.py - sm.py) * 0.12;

  if (gl) {
    const H = canvas.height / dpr;
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.uniform2f(U.uRes, canvas.width, canvas.height);
    gl.uniform1f(U.uTime, t);
    gl.uniform1f(U.uDpr, dpr);
    gl.uniform2f(U.uMouse, sm.x, sm.y);
    gl.uniform2f(U.uMousePx, sm.px * dpr, (H - sm.py) * dpr);
    gl.uniform2f(U.uCore, (slotX + core.x) * dpr, (H - slotY - core.y) * dpr);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  const k = t / STEP, step = Math.floor(k), f = k - step;
  const cur = step % nodes.length;
  // Where two cards would not fit side by side, only the newest one shows.
  const keep = single ? 1 : 2;
  nodes.forEach((n, i) => {
    const active = i === cur;
    const arrived = f >= 0.3;
    n.pulse.style.opacity = active && f < 0.34 ? 1 : 0;
    n.pulse.style.strokeDashoffset = String(-(n.len - 30) * (active ? Math.min(f / 0.32, 1) : 1));
    n.el.classList.toggle("hot", active && arrived);
    const age = ((step - i) % nodes.length + nodes.length) % nodes.length - (arrived ? 0 : 1);
    const show = active ? arrived : age >= 0 && age < keep;
    n.card.classList.toggle("show", show);
    n.card.classList.toggle("on", show && (!active || f > 0.45));
    const par = narrow ? 0 : 8;
    n.card.style.transform = `translate3d(${n.cx + sm.x * par}px, ${n.cy + Math.sin(t * 0.6 + i * 1.7) * 4 - sm.y * par}px, 0)`;
  });
  far.forEach((n, i) => {
    const g = (t * 0.45 + i * 0.5) % 2.2;
    n.pulse.style.opacity = !narrow && g < 1 ? 0.55 : 0;
    n.pulse.style.strokeDashoffset = String(-(n.len - 30) * (1 - Math.min(g, 1)));
  });
  coreEl.classList.toggle("fire", f < 0.3);
  if (step !== lastStep) {
    lastStep = step;
    statusText.textContent = nodes[cur].phrase;
  }
  status.style.transform = `translate3d(${core.x - status.offsetWidth / 2}px, ${statusY}px, 0)`;
}

// ── Run only while the hero is on screen ──
let running = false, visible = true, raf = 0, clock = 0, last = 0;
function frame(now) {
  clock += Math.min((now - last) / 1000, 0.1);
  last = now;
  render(clock);
  raf = requestAnimationFrame(frame);
}
function setRunning(on) {
  if (on === running) return;
  running = on;
  if (on) { last = performance.now(); raf = requestAnimationFrame(frame); }
  else cancelAnimationFrame(raf);
}
const update = () => setRunning(!reduced && visible && !document.hidden);

// A still frame with two cards out and their labels on.
const STILL = STEP * 5 + 1.6;
clock = reduced ? STILL : 0.9;
layout();
render(clock);

new IntersectionObserver(([e]) => { visible = e.isIntersecting; update(); }).observe(hero);
document.addEventListener("visibilitychange", update);
const relayout = () => { layout(); render(clock); };
addEventListener("resize", relayout);
document.fonts?.ready.then(relayout);
update();
