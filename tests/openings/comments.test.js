const test = require("node:test");
const assert = require("node:assert");
const { parseComment } = require("../../src/scripts/openings/comments.js");

test("labels", () => {
  assert.deepStrictEqual(
    parseComment("Name: Najdorf. Note: counterplay on the queenside. Idea: a6 keeps Nb5 out.\nWhite: Be3, f3. Black: b5-b4. Watch: Poisoned Pawn."),
    { name: "Najdorf", note: "counterplay on the queenside", idea: "a6 keeps Nb5 out.", white: "Be3, f3.", black: "b5-b4.", watch: "Poisoned Pawn." }
  );
});

test("strips lichess shapes", () => {
  assert.deepStrictEqual(parseComment("Idea: x. [%cal Ga1a2] [%csl Re4]"), { idea: "x." });
});

test("unlabelled text is ignored", () => {
  assert.deepStrictEqual(parseComment("just a remark"), {});
});
