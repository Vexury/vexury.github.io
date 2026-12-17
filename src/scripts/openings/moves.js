const { Chess } = require("chess.js");

const ORDER = ["q", "r", "b", "n"];

function resolveMove(fen, from, to) {
  const chess = new Chess(fen);
  const found = chess.moves({ square: from, verbose: true }).filter((m) => m.to === to);
  if (!found.length) return null;
  if (found[0].promotion) {
    const options = ORDER.map((p) => found.find((m) => m.promotion === p)).filter(Boolean).map((m) => m.san);
    return { promotion: true, options };
  }
  return { san: found[0].san };
}

function squareAt(px, py, size, orientation) {
  if (px < 0 || py < 0 || px >= size || py >= size) return null;
  const cell = size / 8;
  const col = Math.floor(px / cell);
  const row = Math.floor(py / cell);
  const file = orientation === "black" ? 7 - col : col;
  const rank = orientation === "black" ? row + 1 : 8 - row;
  return "abcdefgh"[file] + rank;
}

module.exports = { resolveMove, squareAt };
