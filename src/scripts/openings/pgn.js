function parsePgn(text) {
  const headers = {};
  const root = { children: [] };
  const stack = [];
  let state = { prev: root, last: null, lastParent: null };
  const s = String(text);
  const n = s.length;
  let i = 0;

  const addComment = (c) => {
    const target = state.last || (stack.length === 0 ? root : null);
    if (!target) return;
    const t = c.replace(/\s+/g, " ").trim();
    if (t) target.comment = target.comment ? target.comment + " " + t : t;
  };

  while (i < n) {
    const ch = s[i];
    if (/\s/.test(ch)) {
      i++;
    } else if (ch === "[") {
      const end = s.indexOf("]", i);
      const body = s.slice(i + 1, end < 0 ? n : end);
      const m = /^\s*(\S+)\s+"((?:[^"\\]|\\.)*)"/.exec(body);
      if (m) headers[m[1]] = m[2].replace(/\\(["\\])/g, "$1");
      i = end < 0 ? n : end + 1;
    } else if (ch === "{") {
      const end = s.indexOf("}", i);
      addComment(s.slice(i + 1, end < 0 ? n : end));
      i = end < 0 ? n : end + 1;
    } else if (ch === ";") {
      const end = s.indexOf("\n", i);
      addComment(s.slice(i + 1, end < 0 ? n : end));
      i = end < 0 ? n : end + 1;
    } else if (ch === "(") {
      stack.push(state);
      state = { prev: state.lastParent || root, last: null, lastParent: null };
      i++;
    } else if (ch === ")") {
      if (stack.length) state = stack.pop();
      i++;
    } else if (ch === "$") {
      i++;
      while (i < n && /\d/.test(s[i])) i++;
    } else {
      let j = i;
      while (j < n && !/[\s{}();$]/.test(s[j])) j++;
      const tok = s.slice(i, j);
      i = j;
      if (/^(1-0|0-1|1\/2-1\/2|\*)$/.test(tok)) {
        if (stack.length === 0) break;
        continue;
      }
      const san = tok.replace(/^\d+\.+/, "").replace(/[!?]+$/, "");
      if (!san) continue;
      const node = { san, children: [] };
      state.prev.children.push(node);
      state.lastParent = state.prev;
      state.last = node;
      state.prev = node;
    }
  }
  return { headers, root };
}

module.exports = { parsePgn };
