const test = require("node:test");
const assert = require("node:assert");
const { buildOpening } = require("../../src/scripts/openings/build.js");
const { compressChains, layoutTree } = require("../../src/scripts/openings/tree-layout.js");

const tags = (moves) =>
  `[Opening "T"]\n[Side "White"]\n[Group "e4"]\n[Order "1"]\n\n${moves}`;
const sicilian = buildOpening(
  tags(
    "1. e4 c5 2. Nf3 {Name: Open.} (2. c3 {Name: Alapin.} d5) 2... d6 (2... Nc6) (2... e6 3. d4 cxd4 4. Nxd4 Nc6 {Name: Taimanov.}) 3. d4 cxd4 4. Nxd4 Nf6 5. Nc3 a6 {Name: Najdorf.} (5... g6 {Name: Dragon.} 6. Be3 Bg7) 6. Be3 {Name: English Attack.} (6. Bg5 {Name: Main Line.}) 6... e5 *",
  ),
  "sic.pgn",
).nodes;

const byLabel = (list, label) => list.find((b) => b.label === label);
const opts = { currentId: null, expandAll: false };

test("chains compress", () => {
  const boxes = compressChains(sicilian);
  assert.ok(byLabel(boxes, "2...d6 3.d4 cxd4 4.Nxd4 Nf6 5.Nc3"));
  assert.strictEqual(byLabel(boxes, "5...a6").name, "Najdorf");
  assert.strictEqual(byLabel(boxes, "2...e6 3.d4 cxd4 4.Nxd4 Nc6").name, "Taimanov");
});

test("branch points end boxes", () => {
  const boxes = compressChains(sicilian);
  const open = byLabel(boxes, "2.Nf3");
  const alapin = byLabel(boxes, "2.c3");
  assert.strictEqual(open.name, "Open");
  assert.strictEqual(alapin.name, "Alapin");
  assert.strictEqual(open.parent, byLabel(boxes, "1.e4 c5").id);
  assert.strictEqual(alapin.parent, open.parent);
});

test("default fold", () => {
  const { boxes } = layoutTree(sicilian, opts);
  assert.ok(byLabel(boxes, "5...a6"));
  assert.ok(byLabel(boxes, "5...g6"));
  assert.ok(byLabel(boxes, "2...e6 3.d4 cxd4 4.Nxd4 Nc6"));
  assert.strictEqual(byLabel(boxes, "6.Be3"), undefined);
  assert.strictEqual(byLabel(boxes, "5...a6").more, 3);
  assert.strictEqual(byLabel(boxes, "5...g6").more, 2);
});

test("path unfolds", () => {
  const { boxes } = layoutTree(sicilian, {
    currentId: "e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 a6 Be3",
    expandAll: false,
  });
  const be3 = byLabel(boxes, "6.Be3");
  assert.ok(be3);
  assert.strictEqual(be3.onPath, true);
});

test("expand all", () => {
  const all = compressChains(sicilian);
  const { boxes } = layoutTree(sicilian, { currentId: null, expandAll: true });
  assert.strictEqual(boxes.length, all.length);
  assert.ok(boxes.every((b) => b.more === 0));
});

test("rows do not overlap", () => {
  for (const o of [opts, { currentId: null, expandAll: true }]) {
    const { boxes } = layoutTree(sicilian, o);
    for (const a of boxes)
      for (const b of boxes)
        if (a !== b && a.depth === b.depth) assert.ok(Math.abs(a.y - b.y) >= 26);
  }
});

test("transposition link", () => {
  const nodes = buildOpening(
    tags("1. e4 c6 2. d4 (2. Nc3 d5 3. d4) 2... d5 3. Nc3 *"),
    "t.pgn",
  ).nodes;
  const { boxes, links } = layoutTree(nodes, { currentId: null, expandAll: true });
  assert.deepStrictEqual(boxes.map((b) => b.label), ["1.e4 c6", "2.d4 d5 3.Nc3", "2.Nc3 d5 3.d4"]);
  assert.deepStrictEqual(links, [{ from: "e4 c6 Nc3 d5 d4", to: "e4 c6 d4 d5 Nc3" }]);
});

test("badge only on boxes with a folded direct child", () => {
  const nodes = buildOpening(
    tags("1. e4 {Name: A.} e5 2. Nf3 {Name: B.} Nc6 3. Bb5 {Name: C.} a6 4. Ba4 Nf6 *"),
    "r.pgn",
  ).nodes;
  const { boxes } = layoutTree(nodes, opts);
  assert.strictEqual(byLabel(boxes, "1.e4").more, 0);
  assert.strictEqual(byLabel(boxes, "1...e5 2.Nf3").more, 5);
  assert.strictEqual(byLabel(boxes, "3...a6 4.Ba4 Nf6"), undefined);
});

test("unnamed path box with folded children gets a badge", () => {
  const nodes = buildOpening(
    tags("1. e4 {Name: A.} e5 2. Nf3 {Name: B.} Nc6 3. Bb5 (3. Bc4) 3... a6 *"),
    "u.pgn",
  ).nodes;
  const { boxes } = layoutTree(nodes, { currentId: "e4 e5 Nf3 Nc6", expandAll: false });
  const nc6 = byLabel(boxes, "2...Nc6");
  assert.ok(nc6 && !nc6.name);
  assert.strictEqual(nc6.more, 3);
});

test("open unfolds the direct children of a box", () => {
  const najdorf = "e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 a6";
  const { boxes } = layoutTree(sicilian, { currentId: najdorf, expandAll: false, open: new Set([najdorf]) });
  assert.strictEqual(byLabel(boxes, "5...a6").more, 0);
  assert.ok(byLabel(boxes, "6.Be3"));
  assert.ok(byLabel(boxes, "6.Bg5"));
  assert.strictEqual(byLabel(boxes, "6...e5"), undefined);
  assert.strictEqual(byLabel(boxes, "6.Be3").more, 1);
});
