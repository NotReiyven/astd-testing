import { MasterUnit } from "../types";
import { normalizeSearchText, scoreUnitSearch } from "./unitSearch";

export interface ParsedPatchEntry {
  kind: "unit" | "note";
  heading: string;
  tierLabel: string | null;
  matchedUnit: MasterUnit | null;
  notes: string[];
}

export interface ParsedChangelogBlock {
  title: string;
  dateLabel: string | null;
  entries: ParsedPatchEntry[];
}

export interface ClassifiedChangeLine {
  kind: "value" | "tag" | "liquidity" | "rarity" | "note";
  label: string | null;
  before: string | null;
  after: string | null;
  raw: string;
  direction: "up" | "down" | "neutral";
}

function isDividerLine(line: string): boolean {
  return /^[-_=*]{3,}$/.test(line.trim());
}

function isTierHeaderLine(line: string): boolean {
  const clean = line.trim().replace(/:$/, "").trim();
  return /^(new(\s+units?)?|added(\s+units?)?|removed(\s+units?)?|tag\s+changes?|rebalances?|misc|other|[sabc][-\s]+tier|tier[-\s]+[sabc]|pure(\s+tier)?|oddities|untiered|gamepasses?(\s*&\s*mounts?)?|bundles?|top[-\s]+[sabc](\s+tier)?|mid[-\s]+[sabc](\s+tier)?|low[-\s]+[sabc](\s+tier)?|high[-\s]+[sabc](\s+tier)?)$/i.test(
    clean
  );
}

function isUpdateHeaderLine(line: string): boolean {
  const t = line.trim();
  return (
    /^last updated(\s*on)?\s*:?/i.test(t) ||
    /^astd\s+value\s+list\s+update/i.test(t) ||
    /^(update|patch\s*notes?|changelog)\s*[#:\-0-9]/i.test(t) ||
    /^\d{1,2}\/\d{1,2}\/\d{2,4}\s*(update|patch|changelog)?$/i.test(t)
  );
}

function isChangeDetailLine(line: string): boolean {
  const t = line.trim();
  if (/^[-•*]\s+/.test(t)) return true;
  if (
    /^(tags?|value|val|rarity|rar|liq(uidity)?|status|note|notes|reason|obt(ainability)?)\b[\s:]/i.test(
      t
    )
  ) {
    return true;
  }
  if (t.includes("→") || t.includes("->") || t.includes("=>")) return true;
  if (/^(up|down|dropped|rose|increased|decreased|moved|changed)\s+(from|to)\b/i.test(t)) {
    return true;
  }
  return false;
}

function hasExplicitVariant(text: string): string[] {
  const matches = text.match(/\(([^)]+)\)/g);
  if (!matches) return [];
  return matches
    .map((m) => normalizeSearchText(m.slice(1, -1)))
    .filter(Boolean);
}

interface UnitLookupIndex {
  byExactName: Map<string, MasterUnit[]>;
  byExactId: Map<string, MasterUnit>;
  byExactSubtitle: Map<string, MasterUnit[]>;
  byExactAlias: Map<string, MasterUnit[]>;
  byBaseName: Map<string, MasterUnit[]>;
  units: MasterUnit[];
}

function pushMap(map: Map<string, MasterUnit[]>, key: string, unit: MasterUnit) {
  if (!key) return;
  const arr = map.get(key);
  if (arr) {
    if (!arr.includes(unit)) arr.push(unit);
  } else {
    map.set(key, [unit]);
  }
}

function buildUnitLookup(units: MasterUnit[]): UnitLookupIndex {
  const byExactName = new Map<string, MasterUnit[]>();
  const byExactId = new Map<string, MasterUnit>();
  const byExactSubtitle = new Map<string, MasterUnit[]>();
  const byExactAlias = new Map<string, MasterUnit[]>();
  const byBaseName = new Map<string, MasterUnit[]>();

  for (const u of units) {
    const normName = normalizeSearchText(u.name);
    const normId = normalizeSearchText(u.id);
    const normSub = normalizeSearchText(u.subtitle || "");
    const baseName = normalizeSearchText(u.name.split("(")[0] || "");

    pushMap(byExactName, normName, u);
    if (normId) byExactId.set(normId, u);
    pushMap(byExactSubtitle, normSub, u);
    pushMap(byBaseName, baseName, u);

    if (Array.isArray(u.aliases)) {
      for (const alias of u.aliases) {
        pushMap(byExactAlias, normalizeSearchText(alias), u);
      }
    }
  }

  return {
    byExactName,
    byExactId,
    byExactSubtitle,
    byExactAlias,
    byBaseName,
    units,
  };
}

function pickBestCandidate(
  candidates: MasterUnit[] | undefined,
  fullHeading: string
): MasterUnit | null {
  if (!candidates || candidates.length === 0) return null;
  if (candidates.length === 1) return candidates[0];

  const normHeading = normalizeSearchText(fullHeading);
  const headingVariants = hasExplicitVariant(fullHeading);
  const wantsShiny = normHeading.includes("shiny");
  const wantsPure = normHeading.includes("pure");
  const wantsGold = normHeading.includes("gold");

  let best = candidates[0];
  let bestScore = -Infinity;

  for (const c of candidates) {
    const cName = normalizeSearchText(c.name);
    const cSub = normalizeSearchText(c.subtitle || "");
    const cVariants = hasExplicitVariant(c.name);
    let score = 0;

    if (cName === normHeading) score += 40;
    if (cSub && normHeading.includes(cSub)) score += 18;
    if (cName && normHeading.includes(cName)) score += 18;

    // Reward matching variant tokens inside parentheses (e.g. Melonswag, Alternative, Pure)
    for (const v of headingVariants) {
      if (cVariants.includes(v) || cName.includes(v) || cSub.includes(v)) {
        score += 25;
      } else {
        score -= 12;
      }
    }
    if (headingVariants.length === 0 && cVariants.length > 0) {
      // Avoid matching "(Pure)" or "(Melonswag)" when sheet wrote plain base unit
      score -= 10;
    }

    const cIsShiny = cName.includes("shiny") || cSub.includes("shiny");
    if (wantsShiny === cIsShiny) score += 8;
    else score -= 12;

    const cIsPure = c.tier === "Pure" || c.id.endsWith("-pure");
    if (wantsPure === cIsPure) score += 8;
    else score -= 12;

    const cIsGold = cName.includes("gold") || cSub.includes("gold");
    if (wantsGold === cIsGold) score += 6;
    else score -= 8;

    if (score > bestScore) {
      bestScore = score;
      best = c;
    }
  }

  return best;
}

export function resolveUnitFromHeading(
  heading: string,
  index: UnitLookupIndex
): MasterUnit | null {
  const cleanHeading = heading.replace(/^[-•*]\s*/, "").trim();
  if (!cleanHeading) return null;

  const fullNorm = normalizeSearchText(cleanHeading);
  if (!fullNorm || fullNorm.length < 2) return null;

  // 1. Direct full match on name or id
  const exactFull = pickBestCandidate(
    index.byExactName.get(fullNorm),
    cleanHeading
  );
  if (exactFull) return exactFull;
  const exactId = index.byExactId.get(fullNorm);
  if (exactId) return exactId;

  // 2. Slash-separated parts (e.g. "Breadcutter / Goblin Slayer" or "Gold Dark Wing / Gold Ulquiorra")
  const parts = cleanHeading
    .split("/")
    .map((p) => p.trim())
    .filter((p) => p.length >= 2);

  // Try exact name match across each part first
  for (const part of parts) {
    const pNorm = normalizeSearchText(part);
    const hit = pickBestCandidate(index.byExactName.get(pNorm), cleanHeading);
    if (hit) return hit;
  }

  // Try exact subtitle match (catches typos in unit name like "Breadcutter / Goblin Slayer")
  for (const part of parts) {
    const pNorm = normalizeSearchText(part);
    const hit = pickBestCandidate(
      index.byExactSubtitle.get(pNorm),
      cleanHeading
    );
    if (hit) return hit;
  }

  // Try exact alias match (catches character names & nicknames)
  for (const part of parts) {
    const pNorm = normalizeSearchText(part);
    const hit = pickBestCandidate(index.byExactAlias.get(pNorm), cleanHeading);
    if (hit) return hit;
  }

  // Try base name (ignoring parenthetical suffix)
  for (const part of parts) {
    const pBase = normalizeSearchText(part.split("(")[0] || "");
    const hit = pickBestCandidate(index.byBaseName.get(pBase), cleanHeading);
    if (hit) return hit;
  }

  // 3. Careful typo-tolerant fallback for short unit headings (avoid false positives on long prose)
  const wordCount = fullNorm.split(" ").filter(Boolean).length;
  if (parts.length <= 2 && wordCount <= 8) {
    for (const part of parts) {
      const pNorm = normalizeSearchText(part);
      if (pNorm.length < 4 || pNorm.split(" ").length > 5) continue;

      let bestUnit: MasterUnit | null = null;
      let bestScore = Number.POSITIVE_INFINITY;
      for (const u of index.units) {
        const s = scoreUnitSearch(u, part);
        if (s < bestScore) {
          bestScore = s;
          bestUnit = u;
        }
      }
      // Accept only exact/prefix/1-typo strong matches (score <= 9.25)
      if (bestUnit && bestScore <= 9.25) {
        // Double-check variant sanity (avoid mapping Shiny -> base or Pure -> non-pure)
        const pLower = pNorm;
        const cLower = normalizeSearchText(`${bestUnit.name} ${bestUnit.subtitle || ""}`);
        if (pLower.includes("shiny") && !cLower.includes("shiny")) continue;
        if (pLower.includes("pure") && bestUnit.tier !== "Pure" && !bestUnit.id.endsWith("-pure")) continue;
        return bestUnit;
      }
    }
  }

  return null;
}

function looksLikeGeneralProse(line: string): boolean {
  const t = line.trim();
  if (t.includes("/") && t.length <= 72) return false;
  const words = t.split(/\s+/).filter(Boolean).length;
  if (words >= 9) return true;
  if (/[.!?]$/.test(t) && words >= 5) return true;
  return false;
}

export function parseChangelogBlocks(
  changelog: string[],
  units: MasterUnit[]
): ParsedChangelogBlock[] {
  if (!changelog || changelog.length === 0) return [];

  const rawLines = changelog.map((l) => l.trim());
  const index = buildUnitLookup(units);

  const blocks: ParsedChangelogBlock[] = [];
  let currentBlock: ParsedChangelogBlock | null = null;
  let currentTier: string | null = null;
  let currentEntry: ParsedPatchEntry | null = null;

  const ensureBlock = (title = "Recent Changes", dateLabel: string | null = null) => {
    if (!currentBlock) {
      currentBlock = { title, dateLabel, entries: [] };
    }
  };

  const flushEntry = () => {
    if (currentEntry && currentBlock) {
      currentBlock.entries.push(currentEntry);
      currentEntry = null;
    }
  };

  const flushBlock = () => {
    flushEntry();
    if (currentBlock && currentBlock.entries.length > 0) {
      blocks.push(currentBlock);
    }
    currentBlock = null;
    currentTier = null;
  };

  for (let i = 0; i < rawLines.length; i++) {
    const line = rawLines[i];
    if (!line || isDividerLine(line)) continue;

    const nextIsUnderline =
      i + 1 < rawLines.length && isDividerLine(rawLines[i + 1]);

    // 1. "Last Updated on: December 23, 2026"
    if (/^last updated(\s*on)?\s*:?/i.test(line)) {
      const dateText = line
        .replace(/^last updated(\s*on)?\s*:?\s*/i, "")
        .trim();
      if (currentBlock && currentBlock.entries.length > 0) {
        flushBlock();
      }
      if (!currentBlock) {
        currentBlock = {
          title: dateText ? `Update · ${dateText}` : "Latest Update",
          dateLabel: dateText || null,
          entries: [],
        };
      } else {
        currentBlock.dateLabel = dateText || currentBlock.dateLabel;
      }
      continue;
    }

    // 2. Tier section header BEFORE checking underline dividers (so "S Tier\n---" never splits an update block!)
    if (isTierHeaderLine(line)) {
      ensureBlock();
      flushEntry();
      currentTier = line.replace(/:$/, "").trim();
      if (nextIsUnderline) i += 1;
      continue;
    }

    // 3. Explicit update title or non-tier underlined header (e.g. "ASTD Value List Update 12/23/26")
    if (nextIsUnderline || isUpdateHeaderLine(line)) {
      if (currentBlock && currentBlock.entries.length > 0) {
        flushBlock();
        currentBlock = {
          title: line,
          dateLabel: null,
          entries: [],
        };
      } else if (currentBlock) {
        currentBlock.title = line;
      } else {
        currentBlock = {
          title: line,
          dateLabel: null,
          entries: [],
        };
      }
      if (nextIsUnderline) i += 1;
      continue;
    }

    ensureBlock();

    // 4. Detail / change line (e.g. "Value: 26,000 -> 28,000", "Liquidity High -> Average")
    if (isChangeDetailLine(line)) {
      const cleanNote = line.replace(/^[-•*]\s*/, "").trim();
      if (!currentEntry || currentEntry.kind === "note") {
        flushEntry();
        currentEntry = {
          kind: "note",
          heading: cleanNote,
          tierLabel: currentTier,
          matchedUnit: null,
          notes: [],
        };
      } else {
        currentEntry.notes.push(cleanNote);
      }
      continue;
    }

    // 5. General prose sentence (not a unit name)
    const matched = resolveUnitFromHeading(line, index);
    if (!matched && looksLikeGeneralProse(line)) {
      flushEntry();
      currentEntry = {
        kind: "note",
        heading: line,
        tierLabel: currentTier,
        matchedUnit: null,
        notes: [],
      };
      flushEntry();
      continue;
    }

    // 6. Unit heading (matched OR looks like "Name / Subtitle" or short unit title)
    flushEntry();
    currentEntry = {
      kind: matched || line.includes("/") ? "unit" : "note",
      heading: line,
      tierLabel: currentTier,
      matchedUnit: matched,
      notes: [],
    };
  }

  flushBlock();
  return blocks;
}

function parseLeadingNumber(text: string): number | null {
  const cleaned = text.replace(/,/g, "").trim();
  const kMatch = cleaned.match(/^(\d+(?:\.\d+)?)\s*k$/i);
  if (kMatch) return parseFloat(kMatch[1]) * 1000;
  const numMatch = cleaned.match(/(\d+(?:\.\d+)?)/);
  if (numMatch) return parseFloat(numMatch[1]);
  return null;
}

export function classifyChangeLine(rawLine: string): ClassifiedChangeLine {
  const raw = rawLine
    .replace(/^[-•*]\s*/, "")
    .replace(/\s*->\s*|\s*=>\s*/g, " → ")
    .trim();

  // Match optional label (with or without colon), e.g.:
  // "Value: 26,000 → 28,000"
  // "Liquidity High → Average"
  // "Tags: Highballed → Stable"
  const fieldMatch = raw.match(
    /^(value|val|tags?|status|liquidity|liq|rarity|rar|note|notes|reason|obt(?:ainability)?)\s*:?\s+(.+)$/i
  );

  let kind: ClassifiedChangeLine["kind"] = "note";
  let label: string | null = null;
  let body = raw;

  if (fieldMatch) {
    const key = fieldMatch[1].toLowerCase();
    body = fieldMatch[2].trim();
    if (key === "value" || key === "val") {
      kind = "value";
      label = "Value";
    } else if (key === "tag" || key === "tags" || key === "status") {
      kind = "tag";
      label = "Tag";
    } else if (key === "liquidity" || key === "liq") {
      kind = "liquidity";
      label = "Liquidity";
    } else if (key === "rarity" || key === "rar") {
      kind = "rarity";
      label = "Rarity";
    } else {
      kind = "note";
      label = key.startsWith("obt") ? "Obt" : "Note";
    }
  }

  let before: string | null = null;
  let after: string | null = null;
  let direction: ClassifiedChangeLine["direction"] = "neutral";

  if (body.includes("→")) {
    const parts = body.split("→").map((p) => p.trim());
    if (parts.length >= 2) {
      before = parts[0];
      after = parts.slice(1).join(" → ");
    }
  }

  if (before && after) {
    if (kind === "value" || kind === "rarity") {
      const n1 = parseLeadingNumber(before);
      const n2 = parseLeadingNumber(after);
      if (n1 !== null && n2 !== null) {
        if (n2 > n1) direction = "up";
        else if (n2 < n1) direction = "down";
      }
    } else if (kind === "liquidity") {
      const rank = (s: string) => {
        const l = s.toLowerCase();
        if (l.includes("high")) return 3;
        if (l.includes("low")) return 1;
        return 2;
      };
      const r1 = rank(before);
      const r2 = rank(after);
      if (r2 > r1) direction = "up";
      else if (r2 < r1) direction = "down";
    }
  }

  return { kind, label, before, after, raw, direction };
}
