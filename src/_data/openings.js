const fs = require("node:fs");
const path = require("node:path");
const { buildOpening } = require("../scripts/openings/build.js");
const { compressChains } = require("../scripts/openings/tree-layout.js");

const GROUPS = ["e4", "d4"];
const EXPLAIN = ["idea", "white", "black", "watch"];

// The no-JS text version of a tree: every box, pre-order, with the explanation
// of any node in its chain.
function fallback(nodes) {
  const byId = new Map(nodes.map((n) => [n.id, n]));
  return compressChains(nodes).map((b) => {
    const out = { depth: b.depth, label: b.label, name: b.name || "", note: b.note || "" };
    for (const k of EXPLAIN) {
      out[k] = b.nodeIds.map((id) => byId.get(id)[k]).filter(Boolean).flat().join(" ");
    }
    return out;
  });
}

module.exports = function () {
  const dir = path.join(__dirname, "..", "openings");
  if (!fs.existsSync(dir)) return [];
  const files = fs.readdirSync(dir).filter((f) => f.endsWith(".pgn")).sort();
  let list = files.map((f) => buildOpening(fs.readFileSync(path.join(dir, f), "utf8"), f));
  if (process.env.ELEVENTY_RUN_MODE === "build") list = list.filter((o) => o.status === "reviewed");
  const drafts = list.filter((o) => o.status === "draft").map((o) => o.slug);
  if (drafts.length) console.log(`openings in draft: ${drafts.join(", ")}`);
  const rank = (g) => GROUPS.indexOf(g);
  list.sort((a, b) => rank(a.group) - rank(b.group) || a.order - b.order);
  // Non-enumerable, so Liquid can read it but the page's inlined JSON skips it.
  for (const o of list) Object.defineProperty(o, "fallback", { value: fallback(o.nodes) });
  return list;
};
