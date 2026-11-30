---
version: 1
slug: "src-lab-html"
primary_target: "src/lab.html"
related_targets: []
---

Scope: new page /lab/ (`src/lab.html`), replaces the Shader Graph viewer as the place for tech-art breakdowns. Visitor mode: Experience.
Audience: hiring managers for rendering roles first, then graphics/gamedev developers.
Job: show the breadth of the VFX Workspace systems (grass, water, clouds, footprints, ground layers, rocks; lichen left out on the owner's decision 2026-11-30, it was a side experiment) in one view, and let a visitor open any system down to its passes.
Proof: captures from VFX Workspace, numbers from the repo docs (docs/grass.md etc.), only measured values.
Constraints: established console-void world (DESIGN.md). Only measured ms values; unmeasured ones are shown as unmeasured. Captures from one run before numbers are compared.
Look reference: the throwaway mock `.impeccable/mocks/lab/` was approved by the owner on 2026-11-27.
Time-based passes: the scrubber over stills is replaced by synced clip passes (trail decay, fill-up), because the capture run delivered every pass series as clips with identical frames.
Unresolved: none.

## Direction contract

THESIS: The lab page is a frame debugger for one island: every system is an event in the frame, and selecting one opens its passes, numbers and the decision behind it. Refuses the card grid of thumbnails with "read more".

OWN-WORLD: Console void ground, glass panes with one hairline, Jost tracked caps for system and event names, Inconsolata for every number, kernel name and buffer size, amber only on the selected event and the focus ring. The render itself is the brightest thing on the page.

STORY: The visitor sees all six systems at once along the frame strip, picks grass, walks its events (tile select, Generate, draw, interaction, cut), sees each pass in the viewport, reads the cost and the one decision, and follows the link to the post when there is one.

FIRST VIEWPORT: Top: frame strip of all systems with real thumbnails, grass selected. Below, three columns: event tree left (narrow), viewport centre taking most of the width with the current pass, properties right (measured values, decision quote). Page title small in the nav band, no hero.

FORM: frame-debugger structure, position 3 on the grounded list, dealt by the roll; seed:c7da7b92cad2f72d.

Signature interaction: selecting an event swaps the viewport pass with a short wipe along the frame direction (GSAP), passes with time (trail decay) get a scrubber. Motion grammar: wipe on pass change, nothing idles. Reduced motion: instant swap.

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance
