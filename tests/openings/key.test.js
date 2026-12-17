const test = require("node:test");
const assert = require("node:assert/strict");
const { Chess } = require("chess.js");
const { positionKey } = require("../../src/scripts/openings/key.js");

function play(moves) {
  const chess = new Chess();
  for (const move of moves.split(" ")) chess.move(move);
  return chess;
}

test("start position key", () => {
  assert.equal(positionKey(new Chess()), "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq -");
});

test("no en passant square without a legal capture", () => {
  assert.ok(positionKey(play("e4")).endsWith(" b KQkq -"));
});

test("en passant square when capture is legal", () => {
  assert.ok(positionKey(play("e4 a6 e5 d5")).endsWith(" w KQkq d6"));
});

test("transposition gives the same key", () => {
  assert.equal(positionKey(play("e4 c6 d4 d5")), positionKey(play("d4 d5 e4 c6")));
});
