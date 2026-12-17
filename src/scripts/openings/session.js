const { Chess } = require("chess.js");
const { positionKey } = require("./key.js");
const { lookupName, splitName } = require("./names.js");

const hasText = (v) => (Array.isArray(v) ? v.length > 0 : !!v);
const explains = (n) => hasText(n.idea) || hasText(n.white) || hasText(n.black) || hasText(n.watch);

class Session {
  constructor(openings, initialSlug) {
    this.openings = openings;
    this.index = openings.map((o) => {
      const byKey = new Map();
      const byId = new Map();
      for (const n of o.nodes) {
        byId.set(n.id, n);
        if (!byKey.has(n.key)) byKey.set(n.key, []);
        byKey.get(n.key).push(n);
      }
      return { byKey, byId };
    });
    this.names = null;
    this.line = [];
    this.cursor = 0;
    const start = openings.findIndex((o) => o.slug === initialSlug);
    this.setSelected(start >= 0 ? start : 0);
    this.orientation = openings[this.selectedIndex].side;
    this.userFlipped = false;
  }

  setSelected(i) {
    this.selectedIndex = i;
    this.selected = this.openings[i].slug;
  }

  select(slug) {
    const i = this.openings.findIndex((o) => o.slug === slug);
    if (i < 0) return;
    this.setSelected(i);
    this.line = [];
    this.cursor = 0;
    this.orientation = this.openings[i].side;
    this.userFlipped = false;
  }

  flip() {
    this.orientation = this.orientation === "white" ? "black" : "white";
    this.userFlipped = true;
  }

  replay(count) {
    const chess = new Chess();
    for (let i = 0; i < count; i++) chess.move(this.line[i]);
    return chess;
  }

  fen() {
    return this.replay(this.cursor).fen();
  }

  keys() {
    const chess = new Chess();
    const out = [positionKey(chess)];
    for (let i = 0; i < this.cursor; i++) {
      chess.move(this.line[i]);
      out.push(positionKey(chess));
    }
    return out;
  }

  lastMove() {
    if (this.cursor === 0) return null;
    const h = this.replay(this.cursor).history({ verbose: true });
    const m = h[h.length - 1];
    return { from: m.from, to: m.to };
  }

  play(san) {
    const chess = this.replay(this.cursor);
    let move;
    try {
      move = chess.move(san);
    } catch {
      return false;
    }
    this.line = this.line.slice(0, this.cursor);
    this.line.push(move.san);
    this.cursor = this.line.length;
    this.autoSwitch();
    return true;
  }

  autoSwitch() {
    const keys = this.keys();
    if (this.index[this.selectedIndex].byKey.has(keys[keys.length - 1])) return;
    let best = -1;
    let bestPly = 0;
    this.openings.forEach((o, i) => {
      let ply = 0;
      for (const k of keys) {
        const nodes = this.index[i].byKey.get(k);
        if (nodes) for (const n of nodes) if (n.ply > ply) ply = n.ply;
      }
      if (ply === 0) return;
      if (ply > bestPly || (ply === bestPly && i === this.selectedIndex)) {
        best = i;
        bestPly = ply;
      }
    });
    if (best < 0 || best === this.selectedIndex) return;
    this.setSelected(best);
    if (!this.userFlipped) this.orientation = this.openings[best].side;
  }

  back() {
    if (this.cursor > 0) this.cursor--;
  }

  forward() {
    if (this.cursor < this.line.length) this.cursor++;
  }

  reset() {
    this.cursor = 0;
    this.orientation = this.openings[this.selectedIndex].side;
    this.userFlipped = false;
  }

  goTo(nodeId) {
    this.line = nodeId.split(" ");
    this.cursor = this.line.length;
  }

  pick(nodes, upTo) {
    if (!nodes) return null;
    const id = this.line.slice(0, upTo).join(" ");
    return nodes.find((n) => n.id === id) || nodes[0];
  }

  view() {
    const { byKey, byId } = this.index[this.selectedIndex];
    const opening = this.openings[this.selectedIndex];
    const keys = this.keys();
    const node = this.pick(byKey.get(keys[this.cursor]), this.cursor);
    let anchor = node;
    let leftAt = null;
    if (!node) {
      for (let i = this.cursor - 1; i >= 0; i--) {
        const hit = this.pick(byKey.get(keys[i]), i);
        if (!hit) continue;
        const ply = i + 1;
        const san = this.line[i];
        anchor = hit;
        leftAt = { id: hit.id, by: ply % 2 === 1 ? `${(ply + 1) / 2}.${san}` : `${ply / 2}...${san}` };
        break;
      }
    }
    const path = [];
    for (let n = anchor; n; n = n.parent === null ? null : byId.get(n.parent)) path.unshift(n);

    let header;
    const hit = lookupName(this.names, keys);
    const named = [...path].reverse().find((n) => n.name);
    if (this.cursor === 0) header = { start: true };
    else if (hit) header = { eco: hit[0], ...splitName(hit[1]) };
    else if (named) header = { eco: "", family: opening.opening, variation: named.name };
    else header = { unknown: true };

    let explain = null;
    if (node && explains(node)) explain = { node, inherited: false };
    else {
      const inherited = [...path].reverse().find((n) => n !== node && explains(n));
      if (inherited) explain = { node: inherited, inherited: true };
    }

    return { node, pathIds: path.map((n) => n.id), leftAt, header, explain };
  }
}

module.exports = { Session };
