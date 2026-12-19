/**
 * Normalizes college names and search queries to support partial names,
 * punctuation variations (e.g. R.V.R. vs RVR), and common spelling variations
 * (e.g. Chalapathi vs Chalapathy, Engg vs Engineering, Technolgy vs Technology).
 */
export function normalizeCollegeText(input: string): string {
  return input
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\benge?g\b/g, "engineering")
    .replace(/\binst\b/g, "institute")
    .replace(/\btech\b/g, "technology")
    .replace(/\buniv\b/g, "university")
    .replace(/\bgovt\b/g, "government")
    .replace(/ph/g, "f")
    .replace(/ee/g, "i")
    .replace(/oo/g, "u")
    .replace(/y\b/g, "i")
    .replace(/\s+/g, " ")
    .trim();
}

export function computeAcronym(input: string): string {
  const stopWords = new Set(["of", "and", "the", "for", "in", "at", "to"]);
  return input
    .toLowerCase()
    .replace(/&/g, " ")
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length > 0 && !stopWords.has(w))
    .map((w) => w[0])
    .join("");
}

function editDistanceAtMostOne(a: string, b: string): boolean {
  if (a === b) return true;
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  let j = 0;
  let edits = 0;
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) {
      i++;
      j++;
    } else {
      edits++;
      if (edits > 1) return false;
      if (a.length > b.length) i++;
      else if (b.length > a.length) j++;
      else {
        i++;
        j++;
      }
    }
  }
  if (i < a.length || j < b.length) edits++;
  return edits <= 1;
}

export function matchesCollegeSearch(
  candidates: Array<string | undefined | null>,
  query: string,
  primaryName = ""
): boolean {
  const rawQ = query.trim();
  if (!rawQ) return true;

  const combinedRaw = candidates.filter(Boolean).join(" ");
  const normCombined = normalizeCollegeText(combinedRaw);
  const normQuery = normalizeCollegeText(rawQ);
  if (!normQuery) return true;

  if (normCombined.includes(normQuery)) return true;

  const acronym = computeAcronym(primaryName || combinedRaw);
  const compactQuery = rawQ.toLowerCase().replace(/[^a-z0-9]/g, "");
  if (compactQuery.length >= 2 && acronym.includes(compactQuery)) {
    return true;
  }

  const hayWords = normCombined.split(" ").filter(Boolean);
  const queryTokens = normQuery.split(" ").filter(Boolean);

  return queryTokens.every((qt) => {
    if (normCombined.includes(qt)) return true;
    if (qt.length >= 2 && acronym.includes(qt)) return true;
    if (qt.length >= 4) {
      return hayWords.some(
        (hw) =>
          hw.startsWith(qt) ||
          (hw.length >= 4 && editDistanceAtMostOne(qt, hw))
      );
    }
    return false;
  });
}
