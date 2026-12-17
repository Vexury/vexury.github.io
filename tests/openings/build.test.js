const test = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const path = require("node:path");
const { Chess } = require("chess.js");
const { buildOpening } = require("../../src/scripts/openings/build.js");
const { positionKey } = require("../../src/scripts/openings/key.js");

const fixture = fs.readFileSync(path.join(__dirname, "../fixtures/openings/mini.pgn"), "utf8");
const byId = (o, id) => o.nodes.find((n) => n.id === id);
const withTags = (tags, moves) =>
  Object.entries(tags).map(([k, v]) => `[${k} "${v}"]`).join("\n") + `\n\n${moves}`;
const base = { Opening: "T", Side: "White", Group: "e4", Order: "1" };

test("metadata", () => {
  const o = buildOpening(fixture, "mini.pgn");
  assert.strictEqual(o.slug, "mini");
  assert.strictEqual(o.opening, "Test Defense");
  assert.strictEqual(o.side, "black");
  assert.strictEqual(o.group, "e4");
  assert.strictEqual(o.order, 1);
  assert.deepStrictEqual(o.summary, ["a", "b"]);
  assert.strictEqual(o.status, "draft");
});

test("node ids and parents", () => {
  const o = buildOpening(fixture, "mini.pgn");
  assert.deepStrictEqual(o.nodes.map((n) => n.id),
    ["e4", "e4 c5", "e4 c5 Nf3", "e4 c5 Nf3 d6", "e4 c5 c3"]);
  assert.strictEqual(byId(o, "e4").parent, null);
  assert.strictEqual(byId(o, "e4 c5 c3").parent, "e4 c5");
  assert.strictEqual(byId(o, "e4 c5 Nf3 d6").ply, 4);
});

test("labels land on nodes", () => {
  const o = buildOpening(fixture, "mini.pgn");
  const n = byId(o, "e4 c5 c3");
  assert.strictEqual(n.name, "Alapin");
  assert.strictEqual(n.note, "push d4");
  assert.ok(!("idea" in byId(o, "e4")));
});

test("keys", () => {
  const o = buildOpening(fixture, "mini.pgn");
  const c = new Chess();
  c.move("e4");
  c.move("c5");
  assert.strictEqual(byId(o, "e4 c5").key, positionKey(c));
});

test("illegal move fails with file and path", () => {
  const text = withTags(base, "1. e4 e5 2. Ke3 *");
  assert.throws(() => buildOpening(text, "mini.pgn"),
    (e) => e.message.includes("mini.pgn") && e.message.includes("e4 e5 Ke3"));
});

test("missing Side tag fails", () => {
  const { Side, ...tags } = base;
  assert.throws(() => buildOpening(withTags(tags, "1. e4 *"), "mini.pgn"), /Side/);
});

test("invalid Side, Group and Order fail", () => {
  assert.throws(() => buildOpening(withTags({ ...base, Side: "Green" }, "1. e4 *"), "m.pgn"), /Side/);
  assert.throws(() => buildOpening(withTags({ ...base, Group: "c4" }, "1. e4 *"), "m.pgn"), /Group/);
  assert.throws(() => buildOpening(withTags({ ...base, Order: "x" }, "1. e4 *"), "m.pgn"), /Order/);
});

test("status defaults to draft", () => {
  assert.strictEqual(buildOpening(withTags(base, "1. e4 *"), "m.pgn").status, "draft");
});

test("ids use canonical chess.js SAN", () => {
  const o = buildOpening(withTags(base, "1. e4 e5 2. Nf3 Nc6 3. Bb5 *").replace("Bb5", "Bb5"), "m.pgn");
  const o2 = buildOpening(withTags(base, "1. e4 d5 2. Bb5 *"), "m.pgn");
  assert.strictEqual(o2.nodes[2].id, "e4 d5 Bb5+");
  assert.strictEqual(o2.nodes[2].san, "Bb5+");
  assert.strictEqual(o.nodes[4].id, "e4 e5 Nf3 Nc6 Bb5");
});

test("duplicate sibling moves fail", () => {
  const text = withTags(base, "1. e4 e5 2. Nf3 (2. Nf3 Nc6) 2... Nc6 *");
  assert.throws(() => buildOpening(text, "mini.pgn"),
    (e) => e.message.includes("mini.pgn") && e.message.includes("e4 e5 Nf3"));
});
