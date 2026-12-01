# The lab page (/lab/)

`/lab/` (`src/lab.html`) shows the tech-art systems from the VFX Workspace Unity project as a frame
debugger. All content lives in `src/_data/lab.json`; `src/scripts/lab.js` (bundled by esbuild) adds the
switching, the controls and the canvas diagrams.

- A system is an object in `systems` with `id`, `name`, `thumb`, `cost` and `events`. `post` adds a
  `blog post` button. A system with an empty `events` array shows as "no capture yet" in the strip.
- An event has `name`, `code` (kernel, pass or file name, shown in mono), `kind` (`capture`, `clip` or
  `diagram`), `hud`, `media`, `title`, `sub`, `rows` (label/value pairs), `why` (the one decision) and `note`.
- `media.type` is `toggle` (several passes, `items[].label`), `scrub` (stills over time, `items[].t` in
  seconds), `split` (before/after, two items), `video` (`src`, optional `poster`) or `diagram`
  (`diagram` names a drawing function in `lab.js`). In `toggle` and `split` an item can be a clip
  (`video` and optional `poster` instead of `src`); the clips of one series play in sync, so they must have
  the same length. What the VFX Workspace still has to deliver is listed in its `docs/lab-captures.md`.
- Diagrams in `lab.js`: `blade`, `sdf`.
- `cost` and every value in `rows` must be measured. Leave `cost` out rather than guess; the strip then
  says "not measured". Stills from one capture series must come from the same camera, or the toggle
  and the split slider jump.
- Lab stills go to `src/images/Lab/` as `Lab_<System>_<Name>.jpg`, about 1600 px wide.
- Deep links: `/lab/#water` opens a system, `/lab/#grass/cut` an event.

## Where things stand

- Systems on the page: grass, water, clouds, ground (detail layers plus footprints) and rocks. Lichen stays off the
  page on purpose (a side experiment for Scarlet O'Beetle). Trees join once they have captures.
- Every cost is GPU time with the system on minus off, two runs, development build, 1920 x 1080, 4x MSAA,
  RTX 4070 Ti, editor closed. Footprints, ground and rocks are below the run-to-run noise and say "within noise".
  The readout bar under the strip (`readout` in `lab.json`) states these settings; update it with every new run.
- Captures, debug passes, web exports and the benchmark are made in the VFX Workspace Unity project. Its
  `docs/lab-captures.md` holds the rules, the shot list, the tools and how to run the benchmark.
- Design: the components are described in `DESIGN.md` (Lab Frame Debugger), the page's direction and decisions in
  `.impeccable/surfaces/src-lab-html.md`.
- Phones: under 640 px the strip wraps to three columns, the event list becomes a row of chips that scrolls the
  selected one into view, and the pass buttons stay on one swipeable row. Test at 360 px (Galaxy S23) after layout
  changes.

