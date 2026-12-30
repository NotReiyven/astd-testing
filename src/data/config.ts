import { FilterKey, TierConfig, UnitStatus, TradeCard } from "../types";

export const FILTERS: FilterKey[] = [
  "All",
  "New",
  "S",
  "A",
  "B",
  "C",
  "Pure",
  "Oddities",
  "Untiered",
];

export const TIER_CONFIG: Record<string, TierConfig> = {
  All: {
    label: "All Tiers",
    units: [],
    badgeChar: "∞",
    badgeColor: "#7289da",
    badgeShadow: "rgba(114,137,218,0.35)",
    subtitle: "Every tracked unit in the value list",
  },
  New: {
    label: "New Units",
    units: [],
    badgeChar: "★",
    badgeColor: "#eab308",
    badgeShadow: "rgba(234, 179, 8, 0.35)",
    subtitle: "Newly released units · Offers vary heavily",
  },
  S: {
    label: "S Tier",
    units: [],
    badgeChar: "S",
    badgeColor: "#dd7e6b",
    badgeShadow: "rgba(221,126,107,0.35)",
    subtitle: "Rarest & most valuable units in the game",
  },
  A: {
    label: "A Tier",
    units: [],
    badgeChar: "A",
    badgeColor: "#a855f7",
    badgeShadow: "rgba(168,85,247,0.35)",
    subtitle: "High-value units with strong demand",
  },
  B: {
    label: "B Tier",
    units: [],
    badgeChar: "B",
    badgeColor: "#3b82f6",
    badgeShadow: "rgba(59,130,246,0.35)",
    subtitle: "Mid-tier units worth holding",
  },
  C: {
    label: "C Tier",
    units: [],
    badgeChar: "C",
    badgeColor: "#22c55e",
    badgeShadow: "rgba(34,197,94,0.28)",
    subtitle: "Lower-value units, good for bulk trades",
  },
  Pure: {
    label: "Pure Tier",
    units: [],
    badgeChar: "P",
    badgeColor: "#9ca3af",
    badgeShadow: "rgba(156,163,175,0.28)",
    subtitle: "Untouched units with no upgrades",
  },
  Oddities: {
    label: "Oddities",
    units: [],
    badgeChar: "O",
    badgeColor: "#8b5cf6",
    badgeShadow: "rgba(139,92,246,0.28)",
    subtitle: "Gamepasses, Eggs, and non-unit tradables",
  },
  Untiered: {
    label: "Untiered",
    units: [],
    badgeChar: "U",
    badgeColor: "#52525b",
    badgeShadow: "rgba(82,82,91,0.28)",
    subtitle: "Units with virtually zero demand or value",
  },
};

export const TIER_STYLES: Record<string, string> = {
  New: "text-black bg-yellow-400 border-yellow-500/40 shadow-xs",
  S: "text-black bg-yellow-400 border-black/20 shadow-xs",
  A: "text-white bg-orange-500 border-white/20 shadow-xs",
  B: "text-white bg-blue-500 border-white/20 shadow-xs",
  C: "text-white bg-emerald-600 border-white/20 shadow-xs",
  Pure: "text-white bg-purple-600 border-white/20 shadow-xs",
};

export const GRID_STATUS_CFG: Record<
  UnitStatus,
  {
    label: string;
    tip: string;
    bg: string;
    border: string;
    color: string;
    tone: string;
    toneLight: string;
    dashed?: boolean;
  }
> = {
  stable: {
    label: "Stable",
    tip: "Stable: Holds steady value and consistently gets fair offers. Unlikely to rise or drop suddenly.",
    bg: "#ffe599",
    border: "rgba(0, 0, 0, 0.2)",
    color: "#ffffff",
    tone: "#fbbf24",
    toneLight: "#92400e",
  },
  unstable: {
    label: "Unstable",
    tip: "Unstable: Value is shaky right now and could rise or drop soon.",
    bg: "#76a5af",
    border: "rgba(0, 0, 0, 0.2)",
    color: "#ffffff",
    tone: "#5eead4",
    toneLight: "#0f766e",
  },
  rising: {
    label: "Rising",
    tip: "Rising: High demand. Traders are regularly paying above listed value to get it.",
    bg: "#34a853",
    border: "rgba(255, 255, 255, 0.2)",
    color: "#ffffff",
    tone: "#34d399",
    toneLight: "#047857",
  },
  dropping: {
    label: "Dropping",
    tip: "Dropping: Losing value. Owners are frequently accepting less than listed value.",
    bg: "#ff0000",
    border: "rgba(255, 255, 255, 0.2)",
    color: "#ffffff",
    tone: "#f87171",
    toneLight: "#b91c1c",
  },
  inflated: {
    label: "Inflated",
    tip: "Inflated: Priced higher than usual right now; risky to overpay for.",
    bg: "#783f04",
    border: "rgba(255, 255, 255, 0.25)",
    color: "#ffffff",
    tone: "#fb923c",
    toneLight: "#c2410c",
  },
  deflated: {
    label: "Deflated",
    tip: "Deflated: Currently trading cheaper than its normal value.",
    bg: "#4285f4",
    border: "rgba(255, 255, 255, 0.2)",
    color: "#ffffff",
    tone: "#60a5fa",
    toneLight: "#1d4ed8",
  },
  varies: {
    label: "Varies",
    tip: "Varies: Offers are inconsistent. Can pull low offers, fair deals, or overpays depending on the buyer.",
    bg: "#674ea7",
    border: "rgba(255, 255, 255, 0.2)",
    color: "#ffffff",
    tone: "#c084fc",
    toneLight: "#7e22ce",
  },
  lowballed: {
    label: "Lowballed",
    tip: "Lowballed: Buyers usually offer below listed value; gets fair value at best.",
    bg: "#ff6d01",
    border: "rgba(0, 0, 0, 0.2)",
    color: "#ffffff",
    tone: "#f97316",
    toneLight: "#c2410c",
  },
  highballed: {
    label: "Highballed",
    tip: "Highballed: Strong demand. Gets fair value at minimum and often pulls overpays.",
    bg: "#00ffff",
    border: "rgba(0, 0, 0, 0.2)",
    color: "#ffffff",
    tone: "#22d3ee",
    toneLight: "#0e7490",
  },
  hyped: {
    label: "Hyped",
    tip: "Hyped: Huge burst of attention (new release or game update) driving big temporary offers.",
    bg: "#0b5394",
    border: "rgba(255, 255, 255, 0.2)",
    color: "#ffffff",
    tone: "#818cf8",
    toneLight: "#4338ca",
  },
  collectible: {
    label: "Collectible",
    tip: "Collectible: Wanted mainly by collectors who may overpay, while normal traders rarely look for it.",
    bg: "#f1c232",
    border: "rgba(0, 0, 0, 0.2)",
    color: "#ffffff",
    tone: "#facc15",
    toneLight: "#a16207",
  },
  gatekept: {
    label: "Gatekept",
    tip: "Gatekept: Owners hold tightly onto this unit and usually refuse to trade without a strong overpay.",
    bg: "#c27ba0",
    border: "rgba(0, 0, 0, 0.2)",
    color: "#ffffff",
    tone: "#f472b6",
    toneLight: "#be185d",
  },
  manipulated: {
    label: "Manipulated",
    tip: "Manipulated: Artificial trades or hoarding are pushing this price around. Trade carefully.",
    bg: "#1f1f1f",
    border: "rgba(255, 255, 255, 0.25)",
    color: "#ffffff",
    tone: "#e5e7eb",
    toneLight: "#1f2937",
  },
  "black-marketed": {
    label: "Black Market",
    tip: "Black Market: Price is distorted by off-platform real-money trading rather than normal in-game trades.",
    bg: "#999999",
    border: "rgba(0, 0, 0, 0.2)",
    color: "#ffffff",
    tone: "#cbd5e1",
    toneLight: "#334155",
    dashed: true,
  },
};

export const RARITY_SCALE: { min: number; max: number; label: string }[] = [
  { min: 0, max: 1, label: "Common - Easily obtainable" },
  { min: 2, max: 4, label: "Uncommon - Somewhat common" },
  { min: 5, max: 7, label: "Rare - Less frequently seen" },
  { min: 8, max: 9, label: "Very Rare - Hard to come by" },
  { min: 10, max: 10, label: "Pretty Rare - ~5,000 Copies (Aqua rarity)" },
  { min: 11, max: 13, label: "Super Rare - A few thousand copies" },
  { min: 14, max: 15, label: "Ultra Rare - ~1,000 Copies or fewer" },
  { min: 16, max: 17, label: "Extremely Rare - ~500 Copies or fewer" },
  { min: 18, max: 18, label: "Insanely Rare - ~200 Copies or fewer" },
  { min: 19, max: 19, label: "Legendary - ~50 Copies or fewer" },
  { min: 20, max: 20, label: "Ultra Mega Rare - 20 Copies or Less" },
];

export const LIQUIDITY_SCALE: Record<string, string> = {
  Low: "Hard to trade (more sellers than buyers right now).",
  Average: "Trades at a normal pace for fair offers.",
  High: "Easy and fast to trade (lots of active buyers).",
};

export function getRarityTooltip(rarity?: number | string | null): string {
  const num = Number(rarity);
  if (rarity === undefined || rarity === null || Number.isNaN(num)) {
    return "Rarity (1 to 20): Shows how scarce copies of this unit are. Higher number means fewer copies exist.";
  }
  const rounded = Math.round(num);
  const entry = RARITY_SCALE.find((r) => rounded >= r.min && rounded <= r.max);
  const desc = entry ? entry.label : "Scarcity rating";
  return `Rarity ${num}/20 (${desc}). Higher number means fewer copies exist.`;
}

export function getLiquidityTooltip(liquidity?: string | null): string {
  const raw = String(liquidity || "Average").trim();
  const low = raw.toLowerCase();
  if (low.includes("high") || low === "hig") {
    return "High Liquidity: Easy and fast to trade. Lots of traders actively want this unit.";
  }
  if (low.includes("low")) {
    return "Low Liquidity: Slower and harder to trade. Fewer active buyers, so finding a good offer takes patience.";
  }
  return "Average Liquidity: Trades at a normal pace when offered at fair value.";
}

export function getObtainabilityTooltip(obt: "OBT" | "UNOB"): string {
  return obt === "UNOB"
    ? "Unobtainable (UNOB): No longer earnable in-game. Can only be obtained through trading."
    : "Obtainable (OBT): Can still be earned or pulled in-game right now.";
}

export const LEVEL_TAG_META: Record<
  "P" | "M" | "R",
  {
    short: "P" | "M" | "R";
    label: string;
    tip: string;
    bg: string;
    text: string;
    border: string;
  }
> = {
  P: {
    short: "P",
    label: "Pure (Lv. 1)",
    tip: "Pure: Level 1 untouched unit with zero XP.",
    bg: "#c084fc",
    text: "#09090b",
    border: "#e9d5ff",
  },
  M: {
    short: "M",
    label: "Max Level",
    tip: "Max: Fully leveled up unit.",
    bg: "#fbbf24",
    text: "#09090b",
    border: "#fde68a",
  },
  R: {
    short: "R",
    label: "Random Level",
    tip: "Random: Leveled above 1, not maxed.",
    bg: "#d4d4d8",
    text: "#09090b",
    border: "#f4f4f5",
  },
};

export function formatShortSubTier(
  tierKey: string,
  subCategory?: string | null
): string {
  const cleanSub = (subCategory || "").trim();
  if (!cleanSub || cleanSub.toLowerCase() === "uncategorized") {
    return tierKey === "Oddities"
      ? "ODD"
      : tierKey === "Untiered"
        ? "UNT"
        : tierKey.toUpperCase();
  }
  const lower = cleanSub.toLowerCase();
  if (["S", "A", "B", "C"].includes(tierKey)) {
    if (lower.includes("top")) return `TOP ${tierKey}`;
    if (lower.includes("high")) return `HIGH ${tierKey}`;
    if (lower.includes("mid")) return `MID ${tierKey}`;
    if (lower.includes("low")) return `LOW ${tierKey}`;
  }
  if (tierKey === "New") return "NEW";
  if (tierKey === "Pure") return "PURE";
  if (tierKey === "Oddities") {
    if (lower.includes("egg")) return "EGG";
    if (lower.includes("box") || lower.includes("crate") || lower.includes("gift"))
      return "BOX";
    if (lower.includes("gamepass") || lower.includes("mount")) return "PASS";
    if (lower.includes("bundle")) return "BUNDLE";
    return "ODD";
  }
  return cleanSub.length <= 10 ? cleanSub.toUpperCase() : tierKey.toUpperCase();
}

export const MODAL_GIVE_SEED: TradeCard[] = [
  {
    id: "ultra-kovegu",
    name: "Ultra Kovegu",
    subtitle: "SSJ3 Gogeta",
    value: 20000,
    qty: 1,
  },
];

export const MODAL_GET_SEED: TradeCard[] = [
  { id: "death", name: "Death", subtitle: "Ryuk", value: 160000, qty: 1 },
];

export const SEARCHABLE_UNITS: {
  id: string;
  name: string;
  subtitle: string;
  value: number;
}[] = [
  { id: "koku-drip", name: "Koku (Drip)", subtitle: "Goku Drip", value: 34000 },
  {
    id: "ultra-kovegu",
    name: "Ultra Kovegu",
    subtitle: "SSJ3 Gogeta",
    value: 20000,
  },
  { id: "death", name: "Death", subtitle: "Ryuk", value: 160000 },
  {
    id: "beardcutter",
    name: "Beardcutter",
    subtitle: "Goblin Slayer",
    value: 210000,
  },
  { id: "slayer-mage", name: "Slayer Mage", subtitle: "Frieren", value: 40000 },
  {
    id: "galaxy-girl",
    name: "Galaxy Girl",
    subtitle: "Sasaki Miyo",
    value: 350000,
  },
  {
    id: "azure-specter",
    name: "Azure Specter",
    subtitle: "Neon Edge",
    value: 3200,
  },
  {
    id: "ember-shard",
    name: "Ember Shard",
    subtitle: "Classic Pure",
    value: 900,
  },
];

export const AQUA_DIALOGUES: Record<string, string[]> = {
  main: [
    "",
    "Listen up, you shut-in NEET! I, the beautiful and wise Goddess Aqua, have descended to save you from getting completely scammed! First, click the ^^Value List^^ channel in the sidebar so we can begin!",
    "Hmph, even someone with your pitiful intelligence stat can do this part. Let's build a mock trade. ^^Click or tap^^ any unit card to open its menu, then toss it into your *Give* or *Get* side! Don't mess this up!",
    "W-Wait! Don't just accept a trade blindly! Are you trying to lose all your value?! Use the divine tool I've graciously bestowed upon you! Click that glowing ^^Calculator^^ button up top to open the Analyzer!",
    "See?! It instantly breaks down the value differences and market momentum! But wait-you're not done! I've enrolled you in the Academy to finish your training. Go complete your Graduation Checklist!",
  ],
  channels: [
    "",
    "Lost, are we? Typical. The sidebar on the left is your holy map! ^^My Inventory^^ is your personal vault. ^^Trading Ads^^ is the live market. And ^^Extra Notices^^ has crucial market rules you probably ignored!",
  ],
  advanced: [
    "",
    "Want to be a pro? The Academy Sandbox tracks your progress. Open your Calculator and use the ^^Pin^^ icon to lock units, or click the ^^Wand^^ to import text trades! Go finish your Graduation Checklist!",
  ],
  developer: [
    "",
    "Oh, you want to know who built this shrine to my greatness? It was my loyal head developer, ^^Reiyven!^^ He spent way too much time coding this instead of going outside.",
  ],
  filters: [
    "",
    "Don't just blindly scroll! Open the ^^Status Dropdown^^ and filter out the trash! Holding onto Dropping units is a one-way ticket to being as broke as I am! Read the Market Theory tab if you're confused!",
  ],
  dictionary: [
    "",
    "I'm a Goddess, not a mind reader! The Smart Parser uses the exact Dictionary logic you can test in the Academy! Teach me your weird abbreviations so I can read your messy trades!",
  ],
  stats: [
    "",
    "Stop staring at the raw value like an idiot! Read the ^^Market Theory^^ tab to understand Rarity, Supply, and Demand. High value means nothing if the unit has terrible Demand!",
  ],
  management: [
    "",
    "Listen closely! When testing offers, click the ^^Pin^^ icon on your 'Give' units. That way, when you clear the board, your core inventory stays put! The Academy tracks this, so go do it!",
  ],
  annoyed: [
    "",
    "Stop poking me! Figure it out yourself or go bother ^^Reiyven^^ with a support ticket! I have Goddess things to do!",
  ],
  academy_grad: [
    "",
    "Oh ho? You actually completed the Graduation Checklist?! I didn't think a NEET like you had the attention span!",
    "I guess my divine guidance is just *that* good! You're officially a certified trader now. Go post an Ad on the live board! ^^Praise Aqua!^^",
  ],
};

export const THEORY_STATUS_TAGS = [
  {
    tag: "Stable",
    bg: "#ffe599",
    border: "rgba(0, 0, 0, 0.15)",
    color: "#18181b",
    def: "Fair and consistently decent offers. Units that are stable are most likely not to move unless something happens.",
  },
  {
    tag: "Unstable",
    bg: "#76a5af",
    border: "rgba(0, 0, 0, 0.15)",
    color: "#09090b",
    def: "If a unit is unstable, it means it could rise or drop at any moment, or stabilize.",
  },
  {
    tag: "Rising",
    bg: "#34a853",
    border: "rgba(255, 255, 255, 0.2)",
    color: "#ffffff",
    def: "If a unit is rising, it means the unit is consistently gaining value in trades.",
  },
  {
    tag: "Dropping",
    bg: "#ff0000",
    border: "rgba(255, 255, 255, 0.2)",
    color: "#ffffff",
    def: "If a unit is dropping, it means owners are consistently taking a loss in value.",
  },
  {
    tag: "Inflated",
    bg: "#783f04",
    border: "rgba(255, 255, 255, 0.25)",
    color: "#ffffff",
    def: "If a unit has this tag, they are inflated and cost way more than they should be worth.",
  },
  {
    tag: "Deflated",
    bg: "#4285f4",
    border: "rgba(255, 255, 255, 0.2)",
    color: "#ffffff",
    def: "If a unit is underpriced, they are deflated and are way cheaper than they should be worth.",
  },
  {
    tag: "Varies",
    bg: "#674ea7",
    border: "rgba(255, 255, 255, 0.2)",
    color: "#ffffff",
    def: "If a unit varies, then it can trade fairly but it can also fluctuate significantly.",
  },
  {
    tag: "Lowballed",
    bg: "#ff6d01",
    border: "rgba(0, 0, 0, 0.15)",
    color: "#09090b",
    def: "If a unit has this tag, it typically trades at fair value or below.",
  },
  {
    tag: "Highballed",
    bg: "#00ffff",
    border: "rgba(0, 0, 0, 0.2)",
    color: "#09090b",
    def: "If a unit has this tag, it typically trades at fair value or above.",
  },
];

export const THEORY_SECONDARY_TAGS = [
  {
    tag: "Hyped",
    bg: "#0b5394",
    border: "rgba(255, 255, 255, 0.2)",
    color: "#ffffff",
    def: "If a unit is hyped, then it can either be a new unit, or something big changed, skyrocketing a units value and demand.",
  },
  {
    tag: "Collectible",
    bg: "#f1c232",
    border: "rgba(0, 0, 0, 0.15)",
    color: "#09090b",
    def: "If a unit has this tag, it means it is sought after by collectors and can get overpays from them. Otherwise, it is unwanted in the general market.",
  },
  {
    tag: "Gatekept",
    bg: "#c27ba0",
    border: "rgba(0, 0, 0, 0.15)",
    color: "#18181b",
    def: "If a unit is gatekept, it means owners are refusing to trade this unit for any reason, waiting for rise or huge overpay, usually.",
  },
  {
    tag: "Manipulated",
    bg: "#1f1f1f",
    border: "rgba(255, 255, 255, 0.25)",
    color: "#ffffff",
    def: "If a unit has this tag, it is currently being influenced/manipulated to change its value or situation.",
  },
  {
    tag: "Black Market",
    bg: "#999999",
    border: "rgba(0, 0, 0, 0.2)",
    color: "#09090b",
    def: "If a unit has this tag, it has been heavily impacted by bmers (people who buy units with real money).",
  },
];

export const THEORY_RARITY_SCALE = [
  { val: 0, def: "Forever Obtainable", color: "#8B0000", textColor: "#fff" },
  { val: 1, def: "Extremely Common", color: "#FF0000", textColor: "#fff" },
  { val: 2, def: "Very Common", color: "#FF0000", textColor: "#fff" },
  { val: 3, def: "Common", color: "#FF0000", textColor: "#fff" },
  { val: 4, def: "Pretty Common", color: "#FF0000", textColor: "#fff" },
  { val: 5, def: "Slightly Uncommon", color: "#FF0000", textColor: "#fff" },
  { val: 6, def: "Uncommon", color: "#FFA500", textColor: "#fff" },
  { val: 7, def: "Pretty Uncommon", color: "#FFA500", textColor: "#fff" },
  { val: 8, def: "Very Uncommon", color: "#FFA500", textColor: "#fff" },
  { val: 9, def: "Slightly Rare", color: "#90EE90", textColor: "#000" },
  {
    val: 10,
    def: "Pretty Rare - About as rare as Aqua (5,000 Copies)",
    color: "#90EE90",
    textColor: "#000",
  },
  { val: 11, def: "Decently Rare", color: "#90EE90", textColor: "#000" },
  { val: 12, def: "Rare", color: "#90EE90", textColor: "#000" },
  {
    val: 13,
    def: "Very Rare - About as Rare as Padoru/Sinbad (1,000 Copies)",
    color: "#90EE90",
    textColor: "#000",
  },
  { val: 14, def: "Very very Rare", color: "#90EE90", textColor: "#000" },
  {
    val: 15,
    def: "Extremely rare - About as Rare as Mai/Douma (500 Copies)",
    color: "#90EE90",
    textColor: "#000",
  },
  { val: 16, def: "Absurdly Rare", color: "#90EE90", textColor: "#000" },
  {
    val: 17,
    def: "Super Rare - About as Rare as Gold Muramasa (Expected around 100 Copies)",
    color: "#32CD32",
    textColor: "#fff",
  },
  { val: 18, def: "Mega Rare", color: "#32CD32", textColor: "#fff" },
  { val: 19, def: "Ultra Rare", color: "#00FFFF", textColor: "#000" },
  {
    val: 20,
    def: "Ultra Mega Rare (20 Copies or Less)",
    color: "#00FFFF",
    textColor: "#000",
  },
];

export const THEORY_LIQUIDITY_SCALE = [
  {
    val: "Low",
    def: "Hard to trade the unit (Supply > Demand)",
    color: "#E57373",
    bg: "#111214",
  },
  {
    val: "Average",
    def: "Average difficulty to trade the unit (Supply = Demand, be it High, Average or Low)",
    color: "#B5BAC1",
    bg: "#111214",
  },
  {
    val: "High",
    def: "Easy to trade the unit (Supply < Demand)",
    color: "#4DB6AC",
    bg: "#111214",
  },
];
