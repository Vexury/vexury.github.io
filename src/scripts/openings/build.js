const { Chess } = require("chess.js");
const { parsePgn } = require("./pgn.js");
const { parseComment } = require("./comments.js");
const { positionKey } = require("./key.js");

const SIDES = ["White", "Black"];
const GROUPS = ["e4", "d4"];

function buildOpening(text, file) {
  const { headers, root } = parsePgn(text);
  const fail = (msg) => {
    throw new Error(`${file}: ${msg}`);
  };

  if (!headers.Opening) fail('missing tag "Opening"');
  if (!SIDES.includes(headers.Side)) fail(`tag "Side" must be White or Black, got ${JSON.stringify(headers.Side)}`);
  if (!GROUPS.includes(headers.Group)) fail(`tag "Group" must be e4 or d4, got ${JSON.stringify(headers.Group)}`);
  const order = Number(headers.Order);
  if (headers.Order === undefined || headers.Order.trim() === "" || !Number.isFinite(order)) {
    fail(`tag "Order" must be a number, got ${JSON.stringify(headers.Order)}`);
  }
  const status = headers.Status ? headers.Status.toLowerCase() : "draft";
  if (status !== "draft" && status !== "reviewed") fail(`tag "Status" must be draft or reviewed, got ${JSON.stringify(headers.Status)}`);

  const summary = (headers.Summary || "").split(";").map((s) => s.trim()).filter(Boolean);
  const chess = new Chess();
  const nodes = [];
  const seen = new Set();

  const walk = (node, path, parentId) => {
    for (const child of node.children) {
      const attempted = [...path, child.san];
      let ok = null;
      try {
        ok = chess.move(child.san);
      } catch (e) {
        ok = null;
      }
      if (!ok) fail(`illegal move "${child.san}" after "${path.join(" ") || "(start)"}" (path ${attempted.join(" ")})`);
      const here = [...path, ok.san];
      const id = here.join(" ");
      if (seen.has(id)) fail(`duplicate move id "${id}"`);
      seen.add(id);
      const out = { id, parent: parentId, san: ok.san, ply: here.length, key: positionKey(chess) };
      const labels = child.comment ? parseComment(child.comment) : {};
      for (const [k, v] of Object.entries(labels)) {
        if (v !== undefined && v !== null && v !== "") out[k] = v;
      }
      nodes.push(out);
      walk(child, here, id);
      chess.undo();
    }
  };
  walk(root, [], null);

  return {
    slug: file.replace(/^.*[\\/]/, "").replace(/\.pgn$/, ""),
    opening: headers.Opening,
    side: headers.Side.toLowerCase(),
    group: headers.Group,
    order,
    summary,
    status,
    nodes,
  };
}

module.exports = { buildOpening };
