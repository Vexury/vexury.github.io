function splitName(name) {
  const i = name.indexOf(": ");
  if (i < 0) return { family: name, variation: "" };
  return { family: name.slice(0, i), variation: name.slice(i + 2) };
}

function lookupName(table, keys) {
  if (!table) return null;
  for (let i = keys.length - 1; i >= 0; i--) {
    const hit = table[keys[i]];
    if (hit) return hit;
  }
  return null;
}

module.exports = { splitName, lookupName };
