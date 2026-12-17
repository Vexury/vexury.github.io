const LABEL = /(?:^|\s)(Name|Note|Idea|White|Black|Watch):/g;

function parseComment(text) {
  const clean = String(text || "").replace(/\[%[^\]]*\]/g, " ");
  const marks = [];
  let m;
  LABEL.lastIndex = 0;
  while ((m = LABEL.exec(clean))) {
    marks.push({ key: m[1].toLowerCase(), start: m.index, valueStart: m.index + m[0].length });
  }
  const out = {};
  marks.forEach((mark, i) => {
    const end = i + 1 < marks.length ? marks[i + 1].start : clean.length;
    let value = clean.slice(mark.valueStart, end).replace(/\s+/g, " ").trim();
    if (mark.key === "name" || mark.key === "note") value = value.replace(/\.$/, "");
    if (value) out[mark.key] = value;
  });
  return out;
}

module.exports = { parseComment };
