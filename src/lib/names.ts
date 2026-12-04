/**
 * Groups typed-in names that are clearly the same person:
 *  - accents ignored (š→s, ė→e, ą→a …), capitals and extra spaces ignored
 *  - y and i treated as the same letter (Dominikas / Dominykas)
 *  - word order ignored (Sušomas Dominykas = Dominykas Sušomas)
 *  - small typos allowed: none under 7 letters, 1 letter for 7–11, 2 for 12+
 */

export type NameCount = { name: string; votes: number };
export type NameGroup = { name: string; votes: number; spellings: NameCount[] };

export function nameKey(raw: string): string {
  return raw
    .normalize("NFD")
    .replace(/\p{M}/gu, "") // strip accents
    .toLowerCase()
    .replace(/y/g, "i")
    .replace(/[^a-z\s]/g, " ")
    .split(/\s+/)
    .filter(Boolean)
    .sort()
    .join(" ");
}

function distance(a: string, b: string): number {
  if (a === b) return 0;
  const prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    let diag = prev[0];
    prev[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const tmp = prev[j];
      prev[j] = Math.min(prev[j] + 1, prev[j - 1] + 1, diag + (a[i - 1] === b[j - 1] ? 0 : 1));
      diag = tmp;
    }
  }
  return prev[b.length];
}

function allowed(a: string, b: string): number {
  const len = Math.min(a.replace(/ /g, "").length, b.replace(/ /g, "").length);
  return len >= 12 ? 2 : len >= 7 ? 1 : 0;
}

/** Same person if the keys match, or are within a small typo distance (checked in both word orders). */
export function sameName(a: string, b: string): boolean {
  if (a === b) return true;
  const lim = allowed(a, b);
  if (lim === 0) return false;
  if (distance(a, b) <= lim) return true;
  // also compare word-by-word with words in their original pairing (typo in a word can change sort order)
  const wa = a.split(" "), wb = b.split(" ");
  if (wa.length !== wb.length || wa.length > 3) return false;
  const perms = (arr: string[]): string[][] =>
    arr.length <= 1 ? [arr] : arr.flatMap((w, i) => perms([...arr.slice(0, i), ...arr.slice(i + 1)]).map((p) => [w, ...p]));
  return perms(wb).some((p) => distance(wa.join(" "), p.join(" ")) <= lim);
}

function niceness(name: string): number {
  const words = name.trim().split(/\s+/);
  const capitalised = words.filter((w) => /^\p{Lu}\p{Ll}/u.test(w)).length;
  const accents = name.normalize("NFD").length - name.length;
  return capitalised * 2 + Math.min(accents, 3);
}

export function groupNames(rows: NameCount[]): NameGroup[] {
  const sorted = [...rows].sort((x, y) => y.votes - x.votes || x.name.localeCompare(y.name));
  const groups: { key: string; g: NameGroup }[] = [];
  for (const r of sorted) {
    const k = nameKey(r.name);
    if (!k) continue;
    const hit = groups.find((x) => sameName(x.key, k));
    if (hit) {
      hit.g.votes += r.votes;
      hit.g.spellings.push(r);
    } else {
      groups.push({ key: k, g: { name: r.name, votes: r.votes, spellings: [r] } });
    }
  }
  // Show the most-voted spelling; on a tie prefer the "nicest" one (Capitalised, with accents like š/ė).
  for (const { g } of groups) {
    const top = [...g.spellings].sort((x, y) => y.votes - x.votes || niceness(y.name) - niceness(x.name))[0];
    // among spellings that differ from the top one only by capitals/accents/word order, show the nicest
    const best = g.spellings
      .filter((sp) => nameKey(sp.name) === nameKey(top.name))
      .sort((x, y) => niceness(y.name) - niceness(x.name) || y.votes - x.votes)[0];
    // if nobody capitalised it, show it capitalised anyway: "lukas petrauskas" → "Lukas Petrauskas"
    g.name = best.name === best.name.toLowerCase()
      ? best.name.replace(/(^|[\s'-])(\p{L})/gu, (_, sep: string, ch: string) => sep + ch.toUpperCase())
      : best.name;
    g.spellings = [best, ...g.spellings.filter((sp) => sp !== best)];
  }
  return groups.map((x) => x.g).sort((a, b) => b.votes - a.votes || a.name.localeCompare(b.name));
}
