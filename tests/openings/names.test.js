const test = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const path = require("node:path");
const { Chess } = require("chess.js");
const { positionKey } = require("../../src/scripts/openings/key.js");
const { splitName, lookupName } = require("../../src/scripts/openings/names.js");
const { buildNameTable } = require("../../scripts/openings/names-table.js");

function keyAfter(...sans) {
  const c = new Chess();
  for (const s of sans) c.move(s);
  return positionKey(c);
}

const TSV =
  "eco\tname\tpgn\nB20\tSicilian Defense\t1. e4 c5\nB90\tSicilian Defense: Najdorf Variation\t1. e4 c5 2. Nf3 d6 3. d4 cxd4 4. Nxd4 Nf6 5. Nc3 a6\n";

test("table from tsv", () => {
  const t = buildNameTable([TSV]);
  assert.deepStrictEqual(t[keyAfter("e4", "c5")], ["B20", "Sicilian Defense"]);
  assert.deepStrictEqual(t[keyAfter("e4", "c5", "Nf3", "d6", "d4", "cxd4", "Nxd4", "Nf6", "Nc3", "a6")], [
    "B90",
    "Sicilian Defense: Najdorf Variation",
  ]);
});

test("first entry wins", () => {
  const tsv = "eco\tname\tpgn\nA00\tFirst\t1. Nf3 Nf6 2. Ng1 Ng8\nA00\tSecond\t1. Nf3 Nf6 2. Ng1 Ng8\n";
  const t = buildNameTable([tsv]);
  assert.strictEqual(t[keyAfter("Nf3", "Nf6", "Ng1", "Ng8")][1], "First");
});

test("real data", () => {
  const dir = path.join(__dirname, "..", "..", "data", "chess-openings");
  const texts = ["a", "b", "c", "d", "e"].map((f) => fs.readFileSync(path.join(dir, f + ".tsv"), "utf8"));
  const t = buildNameTable(texts);
  assert.ok(Object.keys(t).length > 3000);
  assert.ok(t[keyAfter("e4", "c6")][1].startsWith("Caro-Kann Defense"));
});

test("walk back", () => {
  const t = buildNameTable([TSV]);
  const keys = [keyAfter(), keyAfter("e4", "c5"), keyAfter("e4", "c5", "Nf3")];
  assert.deepStrictEqual(lookupName(t, keys), ["B20", "Sicilian Defense"]);
});

test("no table", () => {
  assert.strictEqual(lookupName(null, [keyAfter()]), null);
});

test("split", () => {
  assert.deepStrictEqual(splitName("Sicilian Defense: Najdorf Variation, English Attack"), {
    family: "Sicilian Defense",
    variation: "Najdorf Variation, English Attack",
  });
  assert.strictEqual(splitName("Sicilian Defense").variation, "");
});
