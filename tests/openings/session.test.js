const test = require("node:test");
const assert = require("node:assert");
const { buildOpening } = require("../../src/scripts/openings/build.js");
const { Session } = require("../../src/scripts/openings/session.js");

const pgn = (name, side, order, moves) =>
  `[Opening "${name}"]\n[Side "${side}"]\n[Group "e4"]\n[Order "${order}"]\n[Status "reviewed"]\n\n${moves}`;

const make = () => [
  buildOpening(pgn("Sicilian Defense", "Black", 1, "1. e4 c5 { Idea: test idea. } 2. Nf3 { Name: Open. } d6 *"), "sicilian.pgn"),
  buildOpening(pgn("Caro-Kann Defense", "Black", 2, "1. e4 c6 2. d4 d5 *"), "caro.pgn"),
  buildOpening(pgn("Italian Game", "White", 3, "1. e4 e5 2. Nf3 *"), "italian.pgn"),
  buildOpening(pgn("King's Gambit", "White", 4, "1. e4 e5 2. f4 *"), "kings.pgn"),
];
const playAll = (s, sans) => sans.forEach((m) => assert.ok(s.play(m)));

test("start", () => {
  const s = new Session(make());
  assert.deepStrictEqual(s.view().header, { start: true });
  assert.strictEqual(s.orientation, "white");
  assert.strictEqual(s.view().node, null);
  assert.strictEqual(s.lastMove(), null);
});

test("auto switch", () => {
  const s = new Session(make(), "sicilian");
  playAll(s, ["e4", "c6"]);
  assert.strictEqual(s.selected, "caro");
  assert.strictEqual(s.orientation, "white");
});

test("tie keeps selection", () => {
  let s = new Session(make(), "kings");
  playAll(s, ["e4", "e5"]);
  assert.strictEqual(s.selected, "kings");
  s = new Session(make(), "italian");
  playAll(s, ["e4", "e5"]);
  assert.strictEqual(s.selected, "italian");
});

test("transposition", () => {
  const s = new Session(make(), "sicilian");
  playAll(s, ["d4", "d5", "e4", "c6"]);
  assert.strictEqual(s.selected, "caro");
  const v = s.view();
  assert.strictEqual(v.node.id, "e4 c6 d4 d5");
  assert.deepStrictEqual(v.pathIds, ["e4", "e4 c6", "e4 c6 d4", "e4 c6 d4 d5"]);
  assert.strictEqual(v.leftAt, null);
});

test("left the tree", () => {
  const s = new Session(make(), "sicilian");
  playAll(s, ["e4", "c5", "Nf3", "d6", "d4"]);
  const v = s.view();
  assert.deepStrictEqual(v.leftAt, { id: "e4 c5 Nf3 d6", by: "3.d4" });
  assert.strictEqual(v.pathIds.length, 4);
  assert.strictEqual(v.node, null);
});

test("left the tree by a black move", () => {
  const s = new Session(make(), "caro");
  playAll(s, ["e4", "c6", "d4", "d6"]);
  s.back();
  s.back();
  s.back();
  s.play("a6");
  assert.deepStrictEqual(s.view().leftAt, { id: "e4", by: "1...a6" });
});

test("back into the tree", () => {
  const s = new Session(make(), "sicilian");
  playAll(s, ["e4", "c5", "Nf3", "d6", "d4"]);
  s.back();
  assert.strictEqual(s.view().node.id, "e4 c5 Nf3 d6");
  assert.strictEqual(s.view().leftAt, null);
});

test("truncate on new move", () => {
  const s = new Session(make(), "sicilian");
  playAll(s, ["e4", "c5", "Nf3"]);
  s.back();
  assert.ok(s.play("c3"));
  assert.deepStrictEqual(s.line, ["e4", "c5", "c3"]);
  s.forward();
  assert.deepStrictEqual(s.line, ["e4", "c5", "c3"]);
  assert.strictEqual(s.cursor, 3);
});

test("manual flip sticks", () => {
  const s = new Session(make(), "sicilian");
  assert.strictEqual(s.orientation, "white");
  s.flip();
  assert.strictEqual(s.orientation, "black");
  assert.ok(s.userFlipped);
  playAll(s, ["e4", "c6"]);
  assert.strictEqual(s.selected, "caro");
  assert.strictEqual(s.orientation, "black");
  s.select("italian");
  assert.strictEqual(s.orientation, "black");
});

test("switch keeps white by default", () => {
  const s = new Session(make(), "sicilian");
  playAll(s, ["e4", "e5", "f4"]);
  assert.strictEqual(s.selected, "kings");
  assert.strictEqual(s.orientation, "white");
});

test("header from table", () => {
  const s = new Session(make(), "sicilian");
  s.names = { "rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq -": ["B00", "King's Pawn Game: Test"] };
  s.play("e4");
  assert.deepStrictEqual(s.view().header, { eco: "B00", family: "King's Pawn Game", variation: "Test" });
});

test("header fallback", () => {
  const s = new Session(make(), "sicilian");
  playAll(s, ["e4", "c5", "Nf3"]);
  assert.deepStrictEqual(s.view().header, { family: "Sicilian Defense", variation: "Open", eco: "" });
  const t = new Session(make(), "sicilian");
  t.play("a3");
  assert.deepStrictEqual(t.view().header, { unknown: true });
});

test("inherited explanation", () => {
  const s = new Session(make(), "sicilian");
  playAll(s, ["e4", "c5"]);
  assert.strictEqual(s.view().explain.node.id, "e4 c5");
  assert.strictEqual(s.view().explain.inherited, false);
  s.play("Nf3");
  const e = s.view().explain;
  assert.strictEqual(e.node.id, "e4 c5");
  assert.strictEqual(e.inherited, true);
});

test("illegal", () => {
  const s = new Session(make());
  assert.strictEqual(s.play("Ke2"), false);
  assert.deepStrictEqual(s.line, []);
});

test("goTo, select, reset, lastMove, fen", () => {
  const s = new Session(make(), "sicilian");
  s.goTo("e4 c5 Nf3");
  assert.deepStrictEqual(s.line, ["e4", "c5", "Nf3"]);
  assert.strictEqual(s.cursor, 3);
  assert.deepStrictEqual(s.lastMove(), { from: "g1", to: "f3" });
  assert.strictEqual(s.keys().length, 4);
  s.select("italian");
  assert.deepStrictEqual(s.line, []);
  assert.strictEqual(s.orientation, "white");
  assert.strictEqual(s.userFlipped, false);
  s.play("e4");
  s.reset();
  assert.strictEqual(s.cursor, 0);
  assert.ok(s.fen().startsWith("rnbqkbnr/pppppppp"));
});

test("no match keeps selection", () => {
  const s = new Session(make(), "italian");
  s.play("a3");
  assert.strictEqual(s.selected, "italian");
});

test("reset clears the manual flip", () => {
  const s = new Session(make(), "sicilian");
  s.flip();
  assert.strictEqual(s.orientation, "black");
  s.reset();
  assert.strictEqual(s.orientation, "white");
  assert.strictEqual(s.userFlipped, false);
  playAll(s, ["e4", "e5", "f4"]);
  assert.strictEqual(s.selected, "kings");
  assert.strictEqual(s.orientation, "white");
});

test("tie without selected match picks first in index order", () => {
  const s = new Session(make(), "caro");
  playAll(s, ["e4", "e5"]);
  assert.strictEqual(s.selected, "italian");
});

test("off-tree explanation is inherited", () => {
  const s = new Session(make(), "sicilian");
  playAll(s, ["e4", "c5", "a3"]);
  const v = s.view();
  assert.strictEqual(v.node, null);
  assert.strictEqual(v.explain.node.id, "e4 c5");
  assert.strictEqual(v.explain.inherited, true);
});
