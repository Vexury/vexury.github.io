const { Chess } = require("chess.js");
const { positionKey } = require("../../src/scripts/openings/key.js");

function buildNameTable(tsvTexts) {
  const table = {};
  for (const text of tsvTexts) {
    const lines = text.split(/\r?\n/);
    for (let i = 1; i < lines.length; i++) {
      if (!lines[i].trim()) continue;
      const [eco, name, pgn] = lines[i].split("\t");
      const chess = new Chess();
      try {
        for (const token of pgn.split(/\s+/)) {
          if (!token || /^\d+\.+$/.test(token)) continue;
          chess.move(token);
        }
      } catch (e) {
        throw new Error(`Cannot replay opening "${name}": ${e.message}`);
      }
      const key = positionKey(chess);
      if (!table[key]) table[key] = [eco, name];
    }
  }
  return table;
}

module.exports = { buildNameTable };
