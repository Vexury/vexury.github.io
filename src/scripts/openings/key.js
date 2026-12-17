function positionKey(chess) {
  const fields = chess.fen().split(" ").slice(0, 4);
  if (fields[3] !== "-" && !chess.moves({ verbose: true }).some((m) => m.flags.includes("e"))) {
    fields[3] = "-";
  }
  return fields.join(" ");
}

module.exports = { positionKey };
