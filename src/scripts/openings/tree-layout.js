const FOLD_NAMES = 2;
const NODE_H = 26;
const PITCH = 40;
const PITCH_NOTE = 52;
const GAP = 28;
const NOTE_W = 200;

function compressChains(nodes) {
  const kids = new Map();
  for (const n of nodes) kids.set(n.id, []);
  for (const n of nodes) if (n.parent !== null) kids.get(n.parent).push(n);
  const byId = new Map(nodes.map((n) => [n.id, n]));
  const ends = (n) => n.name || n.note || kids.get(n.id).length !== 1;

  const boxes = [];
  const boxOf = new Map();
  for (const n of nodes) {
    const p = n.parent === null ? null : byId.get(n.parent);
    if (p && !ends(p)) continue;
    const chain = [n];
    let last = n;
    while (!ends(last)) {
      last = kids.get(last.id)[0];
      chain.push(last);
    }
    const parentBox = p ? boxOf.get(p.id) : null;
    const parts = chain.map((c, i) => {
      const num = Math.ceil(c.ply / 2);
      if (c.ply % 2 === 1) return `${num}.${c.san}`;
      return i === 0 ? `${num}...${c.san}` : c.san;
    });
    const box = {
      id: last.id,
      nodeIds: chain.map((c) => c.id),
      parent: parentBox ? parentBox.id : null,
      depth: parentBox ? parentBox.depth + 1 : 0,
      label: parts.join(" "),
    };
    if (last.name) box.name = last.name;
    if (last.note) box.note = last.note;
    boxes.push(box);
    for (const c of chain) boxOf.set(c.id, box);
  }
  return boxes;
}

function layoutTree(nodes, { currentId, expandAll, open }) {
  const all = compressChains(nodes);
  const boxById = new Map(all.map((b) => [b.id, b]));
  const kids = new Map(all.map((b) => [b.id, []]));
  for (const b of all) if (b.parent !== null) kids.get(b.parent).push(b);

  const owner = new Map();
  for (const b of all) for (const id of b.nodeIds) owner.set(id, b);

  const path = new Set();
  if (currentId && owner.has(currentId)) {
    for (let b = owner.get(currentId); b; b = b.parent === null ? null : boxById.get(b.parent)) path.add(b.id);
  }

  const named = new Map();
  const visible = new Set();
  for (const b of all) {
    const count = b.parent === null ? 0 : named.get(b.parent);
    named.set(b.id, count + (b.name ? 1 : 0));
    const opened = open && b.parent !== null && open.has(b.parent) && visible.has(b.parent);
    if (expandAll || count < FOLD_NAMES || path.has(b.id) || opened) visible.add(b.id);
  }

  const hiddenBelow = (b) =>
    kids.get(b.id).reduce((s, c) => s + (visible.has(c.id) ? 0 : subtreeNodes(c)), 0);
  const subtreeNodes = (b) =>
    b.nodeIds.length + kids.get(b.id).reduce((s, c) => s + subtreeNodes(c), 0);

  const vis = all.filter((b) => visible.has(b.id));
  const bw = (b) => 8 * b.label.length + 20;
  const lw = (b) => Math.max(b.name ? 9 * b.name.length + 16 : 0, b.note ? Math.min(6 * b.note.length, NOTE_W) + 16 : 0);

  const depths = Math.max(0, ...vis.map((b) => b.depth)) + 1;
  const colW = new Array(depths).fill(0);
  const boxW = new Array(depths).fill(0);
  const labW = new Array(depths).fill(0);
  for (const b of vis) {
    boxW[b.depth] = Math.max(boxW[b.depth], bw(b));
    labW[b.depth] = Math.max(labW[b.depth], lw(b));
  }
  const xs = [];
  let x = 0;
  for (let d = 0; d < depths; d++) {
    colW[d] = boxW[d] + labW[d];
    xs.push(x);
    x += colW[d] + GAP;
  }
  const width = Math.max(0, x - GAP);

  const ys = new Map();
  let cursor = 0;
  const place = (b) => {
    const vk = kids.get(b.id).filter((c) => visible.has(c.id));
    if (vk.length === 0) {
      ys.set(b.id, cursor);
      cursor += b.note ? PITCH_NOTE : PITCH;
      return;
    }
    vk.forEach(place);
    ys.set(b.id, (ys.get(vk[0].id) + ys.get(vk[vk.length - 1].id)) / 2);
  };
  for (const b of vis) if (b.parent === null) place(b);
  const height = vis.length ? Math.max(...ys.values()) + NODE_H : 0;

  const boxes = vis.map((b) => ({
    ...b,
    x: xs[b.depth],
    y: ys.get(b.id),
    w: bw(b),
    more: hiddenBelow(b),
    onPath: path.has(b.id),
  }));

  const edges = vis
    .filter((b) => b.parent !== null)
    .map((b) => ({ from: b.parent, to: b.id, onPath: path.has(b.id) }));

  const keyOwner = new Map();
  const links = [];
  const seen = new Set();
  const nodeById = new Map(nodes.map((n) => [n.id, n]));
  for (const b of vis) {
    for (const id of b.nodeIds) {
      const key = nodeById.get(id).key;
      const first = keyOwner.get(key);
      if (first === undefined) keyOwner.set(key, b.id);
      else if (first !== b.id) {
        const pair = `${b.id}|${first}`;
        if (!seen.has(pair)) {
          seen.add(pair);
          links.push({ from: b.id, to: first });
        }
      }
    }
  }

  return { boxes, edges, links, width, height };
}

module.exports = { compressChains, layoutTree, FOLD_NAMES };
