import type { MasterUnit } from "../types";

export interface SearchableUnit {
  id: string;
  name: string;
  subtitle?: string;
  aliases?: string[];
  tier?: string;
  subCategory?: string;
}

/**
 * Normalizes text for resilient search matching:
 * lowercases, strips accents/diacritics, removes punctuation, collapses spaces.
 */
export function normalizeSearchText(value: string): string {
  if (!value) return "";
  return value
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

/**
 * Computes optimal string alignment (restricted Damerau-Levenshtein) distance
 * with early exit when the minimum possible distance exceeds `maxDist`.
 * Treats adjacent character transpositions (e.g. "frierne" -> "frieren") as 1 edit.
 */
export function getBoundedEditDistance(
  a: string,
  b: string,
  maxDist: number
): number {
  const lenA = a.length;
  const lenB = b.length;
  if (a === b) return 0;
  if (Math.abs(lenA - lenB) > maxDist) return maxDist + 1;
  if (lenA === 0) return lenB <= maxDist ? lenB : maxDist + 1;
  if (lenB === 0) return lenA <= maxDist ? lenA : maxDist + 1;

  let prevPrev = new Uint8Array(lenB + 1);
  let prev = new Uint8Array(lenB + 1);
  let curr = new Uint8Array(lenB + 1);

  for (let j = 0; j <= lenB; j++) prev[j] = j;

  for (let i = 1; i <= lenA; i++) {
    curr[0] = i;
    let rowMin = curr[0];
    const charA = a.charCodeAt(i - 1);

    for (let j = 1; j <= lenB; j++) {
      const charB = b.charCodeAt(j - 1);
      const cost = charA === charB ? 0 : 1;

      let best = Math.min(
        prev[j] + 1, // deletion
        curr[j - 1] + 1, // insertion
        prev[j - 1] + cost // substitution
      );

      // Adjacent transposition
      if (
        i > 1 &&
        j > 1 &&
        charA === b.charCodeAt(j - 2) &&
        a.charCodeAt(i - 2) === charB
      ) {
        best = Math.min(best, prevPrev[j - 2] + 1);
      }

      curr[j] = best;
      if (best < rowMin) rowMin = best;
    }

    if (rowMin > maxDist) return maxDist + 1;

    const tmp = prevPrev;
    prevPrev = prev;
    prev = curr;
    curr = tmp;
  }

  return prev[lenB];
}

function getAllowedTypos(tokenLength: number): number {
  if (tokenLength <= 3) return 0;
  if (tokenLength <= 6) return 1;
  return 2;
}

interface IndexedUnit {
  name: string;
  id: string;
  subtitle: string;
  aliases: string[];
  compactName: string;
  tokens: string[];
  fullHaystack: string;
  compactHaystack: string;
}

const unitIndexCache = new WeakMap<SearchableUnit, IndexedUnit>();

function getIndexedUnit(unit: SearchableUnit): IndexedUnit {
  const cached = unitIndexCache.get(unit);
  if (cached) return cached;

  const name = normalizeSearchText(unit.name || "");
  const id = normalizeSearchText(unit.id || "");
  const subtitle = normalizeSearchText(unit.subtitle || "");
  const aliases = (unit.aliases || [])
    .map((a) => normalizeSearchText(a))
    .filter(Boolean);

  const uniqueAliases = Array.from(new Set(aliases));
  const fullParts = [name, subtitle, id, ...uniqueAliases].filter(Boolean);
  const fullHaystack = fullParts.join(" ");
  const tokens = Array.from(
    new Set(fullHaystack.split(" ").filter((t) => t.length > 0))
  );

  const indexed: IndexedUnit = {
    name,
    id,
    subtitle,
    aliases: uniqueAliases,
    compactName: name.replace(/\s+/g, ""),
    tokens,
    fullHaystack,
    compactHaystack: fullHaystack.replace(/\s+/g, ""),
  };

  unitIndexCache.set(unit, indexed);
  return indexed;
}

function matchSingleToken(
  token: string,
  indexed: IndexedUnit
): { matched: boolean; fuzzyPenalty: number } {
  // Fast exact / substring checks first
  if (indexed.fullHaystack.includes(token)) {
    return { matched: true, fuzzyPenalty: 0 };
  }
  if (token.length >= 4 && indexed.compactHaystack.includes(token)) {
    return { matched: true, fuzzyPenalty: 0 };
  }

  const maxTypos = getAllowedTypos(token.length);
  if (maxTypos === 0) {
    return { matched: false, fuzzyPenalty: 0 };
  }

  let bestDist = maxTypos + 1;

  for (let i = 0; i < indexed.tokens.length; i++) {
    const candidate = indexed.tokens[i];
    if (candidate.length < 3) continue;

    // Prefix-typo check for longer queries (e.g. "ulquior" or "frier")
    if (candidate.length > token.length + maxTypos) {
      const prefix = candidate.slice(0, token.length);
      const pDist = getBoundedEditDistance(token, prefix, 1);
      if (pDist < bestDist) {
        bestDist = pDist;
        if (bestDist === 1) break;
      }
      continue;
    }

    const dist = getBoundedEditDistance(token, candidate, maxTypos);
    if (dist < bestDist) {
      bestDist = dist;
      if (bestDist === 1) break;
    }
  }

  if (bestDist <= maxTypos) {
    return { matched: true, fuzzyPenalty: bestDist };
  }

  return { matched: false, fuzzyPenalty: 0 };
}

/**
 * Scores how well a unit matches a search query.
 * Lower score = better match. `Infinity` = no match.
 */
export function scoreUnitSearch(
  unit: SearchableUnit,
  rawQuery: string
): number {
  const q = normalizeSearchText(rawQuery);
  if (!q) return 0;

  const indexed = getIndexedUnit(unit);
  const compactQ = q.replace(/\s+/g, "");

  if (indexed.name === q || indexed.id === q || indexed.compactName === compactQ) {
    return 0;
  }
  if (indexed.aliases.includes(q)) return 1;
  if (indexed.name.startsWith(q)) return 2;
  if (indexed.id.startsWith(q)) return 3;
  if (indexed.aliases.some((a) => a.startsWith(q))) return 4;
  if (indexed.name.includes(q)) return 5;
  if (indexed.subtitle.includes(q)) return 6;
  if (indexed.aliases.some((a) => a.includes(q)) || indexed.id.includes(q)) {
    return 7;
  }

  // Multi-token AND match (exact/substring or typo-tolerant)
  const qTokens = q.split(" ").filter(Boolean);
  if (qTokens.length > 0) {
    let totalPenalty = 0;
    for (let i = 0; i < qTokens.length; i++) {
      const res = matchSingleToken(qTokens[i], indexed);
      if (!res.matched) {
        // Also try matching compact multi-word query against whole alias phrases (e.g. "frieran")
        if (qTokens.length === 1 && q.length >= 5) {
          const maxPhraseDist = getAllowedTypos(q.length);
          const phraseCandidates = [indexed.name, indexed.subtitle, ...indexed.aliases];
          let bestPhrase = maxPhraseDist + 1;
          for (const phrase of phraseCandidates) {
            if (!phrase) continue;
            const d = getBoundedEditDistance(q, phrase, maxPhraseDist);
            if (d < bestPhrase) bestPhrase = d;
          }
          if (bestPhrase <= maxPhraseDist) {
            return 9 + bestPhrase * 0.25;
          }
        }
        return Number.POSITIVE_INFINITY;
      }
      totalPenalty += res.fuzzyPenalty;
    }

    if (totalPenalty === 0) {
      return 8;
    }
    return 9 + totalPenalty * 0.25;
  }

  return Number.POSITIVE_INFINITY;
}

export function matchesUnitSearch(
  unit: SearchableUnit,
  rawQuery: string
): boolean {
  if (!rawQuery || !rawQuery.trim()) return true;
  return Number.isFinite(scoreUnitSearch(unit, rawQuery));
}

export function filterAndRankUnits<T extends MasterUnit>(
  units: T[],
  rawQuery: string
): T[] {
  const q = normalizeSearchText(rawQuery);
  if (!q) return units;

  const scored: Array<{ unit: T; score: number }> = [];
  for (let i = 0; i < units.length; i++) {
    const unit = units[i];
    const score = scoreUnitSearch(unit, rawQuery);
    if (Number.isFinite(score)) {
      scored.push({ unit, score });
    }
  }

  scored.sort((a, b) => a.score - b.score);
  return scored.map((entry) => entry.unit);
}
