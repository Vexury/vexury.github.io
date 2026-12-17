const test = require("node:test");
const assert = require("node:assert/strict");
const { resolveMove, squareAt } = require("../../src/scripts/openings/moves.js");

const START = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";

test("normal move", () => {
  assert.deepEqual(resolveMove(START, "e2", "e4"), { san: "e4" });
});

test("castling by king move", () => {
  const fen = "r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1";
  assert.deepEqual(resolveMove(fen, "e1", "g1"), { san: "O-O" });
  assert.deepEqual(resolveMove(fen, "e1", "c1"), { san: "O-O-O" });
});

test("promotion asks", () => {
  assert.deepEqual(resolveMove("8/P7/8/7k/8/8/8/K7 w - - 0 1", "a7", "a8"), {
    promotion: true,
    options: ["a8=Q", "a8=R", "a8=B", "a8=N"],
  });
});

test("illegal", () => {
  assert.equal(resolveMove(START, "e2", "e5"), null);
});

test("squareAt", () => {
  assert.equal(squareAt(10, 790, 800, "white"), "a1");
  assert.equal(squareAt(790, 10, 800, "white"), "h8");
  assert.equal(squareAt(10, 790, 800, "black"), "h8");
  assert.equal(squareAt(-5, 10, 800, "white"), null);
});
