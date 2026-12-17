const fs = require("node:fs");
const path = require("node:path");
const { buildNameTable } = require("../scripts/openings/names-table.js");

module.exports = class {
  data() {
    return { permalink: "/openings/names.json", eleventyExcludeFromCollections: true };
  }

  render() {
    const dir = path.join(__dirname, "..", "data", "chess-openings");
    const texts = ["a", "b", "c", "d", "e"].map((f) => fs.readFileSync(path.join(dir, f + ".tsv"), "utf8"));
    return JSON.stringify(buildNameTable(texts));
  }
};
