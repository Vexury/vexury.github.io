const fs = require("node:fs");
const path = require("node:path");
const { buildOpening } = require("../scripts/openings/build.js");

module.exports = function () {
  const dir = path.join(__dirname, "..", "openings");
  if (!fs.existsSync(dir)) return [];
  const files = fs.readdirSync(dir).filter((f) => f.endsWith(".pgn")).sort();
  let list = files.map((f) => buildOpening(fs.readFileSync(path.join(dir, f), "utf8"), f));
  if (process.env.ELEVENTY_RUN_MODE === "build") list = list.filter((o) => o.status === "reviewed");
  const drafts = list.filter((o) => o.status === "draft").map((o) => o.slug);
  if (drafts.length) console.log(`openings in draft: ${drafts.join(", ")}`);
  const rank = (g) => GROUPS.indexOf(g);
  return list.sort((a, b) => rank(a.group) - rank(b.group) || a.order - b.order);
};

const GROUPS = ["e4", "d4"];
