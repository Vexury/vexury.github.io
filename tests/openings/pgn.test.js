const test = require("node:test");
const assert = require("node:assert");
const { parsePgn } = require("../../src/scripts/openings/pgn.js");

const sans = (n) => n.children.map((c) => c.san);

test("headers", () => {
  const { headers } = parsePgn('[Opening "Sicilian Defense"]\n[Side "Black"]\n\n1. e4 c5 *');
  assert.strictEqual(headers.Opening, "Sicilian Defense");
  assert.strictEqual(headers.Side, "Black");
});

test("main line", () => {
  const { root } = parsePgn("1. e4 c5 2. Nf3 *");
  const e4 = root.children[0];
  assert.strictEqual(e4.san, "e4");
  const c5 = e4.children[0];
  assert.strictEqual(c5.san, "c5");
  const nf3 = c5.children[0];
  assert.strictEqual(nf3.san, "Nf3");
  assert.strictEqual(nf3.children.length, 0);
});

test("variation is a sibling", () => {
  const { root } = parsePgn("1. e4 c5 2. Nf3 (2. c3 d5) 2... d6 *");
  const c5 = root.children[0].children[0];
  assert.deepStrictEqual(sans(c5), ["Nf3", "c3"]);
  assert.deepStrictEqual(sans(c5.children[1]), ["d5"]);
  assert.deepStrictEqual(sans(c5.children[0]), ["d6"]);
});

test("nested variations", () => {
  const { root } = parsePgn("1. e4 e5 (1... c5 2. Nf3 (2. c3)) 2. Nf3 *");
  const e4 = root.children[0];
  assert.deepStrictEqual(sans(e4), ["e5", "c5"]);
  assert.deepStrictEqual(sans(e4.children[1]), ["Nf3", "c3"]);
});

test("lichess export noise", () => {
  const { root } = parsePgn("{ intro } 1. e4 $1 c5!? { Name: Sicilian. [%cal Gc5d4] } 2. Nf3 *");
  assert.strictEqual(root.comment, "intro");
  const e4 = root.children[0];
  const c5 = e4.children[0];
  assert.deepStrictEqual([e4.san, c5.san, c5.children[0].san], ["e4", "c5", "Nf3"]);
  assert.ok(c5.comment.includes("Name: Sicilian."));
});
