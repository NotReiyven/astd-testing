import { createClient } from "@supabase/supabase-js";
import fs from "fs";
import path from "path";
import { apiLogger } from "../_lib/logger.js";

export const config = {
  maxDuration: 15,
};

interface UnitStateRow {
  unit_id: string;
  value: number | null;
  value_type: string;
  value_display: string | null;
  value_min: number | null;
  rarity: number;
  liquidity: string;
  status: string;
  notice: string | null;
  tier: string;
}

interface LocalUnitMeta {
  id: string;
  name: string;
  subtitle: string;
  notice: string;
  obtainability: string;
  aliases: string[];
}

interface CacheEntry {
  data: UnitStateRow | null;
  name: string;
  subtitle: string;
  notice: string;
  obtainability: string;
  cachedAt: number;
}

const memoryCache = new Map<string, CacheEntry>();
const CACHE_TTL_MS = 5 * 60 * 1000; // 5 minutes

let cachedBaseHtml: string | null = null;
let localMetaMap: Map<string, LocalUnitMeta> | null = null;
let aliasMap: Map<string, string> | null = null;
let supabaseClient: ReturnType<typeof createClient> | null = null;

function escapeHtml(str: string): string {
  if (!str) return "";
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

function escapeJson(str: string): string {
  if (!str) return "";
  return String(str).replace(/\\/g, "\\\\").replace(/"/g, '\\"');
}

function getSupabase() {
  if (supabaseClient) return supabaseClient;
  const url = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL;
  const key =
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.VITE_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) return null;
  supabaseClient = createClient(url, key);
  return supabaseClient;
}

function getBaseHtml(): string {
  if (cachedBaseHtml) return cachedBaseHtml;
  const candidatePaths = [
    path.join(process.cwd(), "dist", "index.html"),
    path.join(process.cwd(), "public", "index.html"),
    path.join(process.cwd(), "index.html"),
  ];

  for (const p of candidatePaths) {
    if (fs.existsSync(p)) {
      try {
        cachedBaseHtml = fs.readFileSync(p, "utf-8");
        return cachedBaseHtml;
      } catch {
        // Continue to next candidate
      }
    }
  }

  return `<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>ASTD Value List</title>
    <meta name="description" content="All Star Tower Defense live trading values and market analytics." />
  </head>
  <body>
    <div id="root"></div>
  </body>
</html>`;
}

function initLocalMetadata() {
  if (localMetaMap && aliasMap) return;

  const metaMap = new Map<string, LocalUnitMeta>();
  const aMap = new Map<string, string>();

  const jsonPath = path.join(process.cwd(), "dist", "unit-meta.json");
  if (fs.existsSync(jsonPath)) {
    try {
      const raw = fs.readFileSync(jsonPath, "utf-8");
      const parsed = JSON.parse(raw) as Record<string, LocalUnitMeta>;
      if (parsed && typeof parsed === "object") {
        for (const [id, meta] of Object.entries(parsed)) {
          if (!meta || typeof meta !== "object") continue;
          const lowerId = id.toLowerCase();
          metaMap.set(lowerId, { ...meta, id: meta.id || id });
          aMap.set(lowerId, id);
          if (Array.isArray(meta.aliases)) {
            for (const alias of meta.aliases) {
              if (typeof alias === "string" && alias.trim().length > 0) {
                aMap.set(alias.toLowerCase().trim(), id);
              }
            }
          }
        }
        if (metaMap.size > 0) {
          localMetaMap = metaMap;
          aliasMap = aMap;
          return;
        }
      }
    } catch (err) {
      apiLogger.warn({
        route: "/api/unitMeta",
        code: "ASTD-META-003",
        message: "Failed to parse dist/unit-meta.json; falling back to source parsing",
        error: err,
      });
    }
  }

  try {
    const filePath = path.join(process.cwd(), "src", "data", "units.ts");
    if (fs.existsSync(filePath)) {
      const content = fs.readFileSync(filePath, "utf-8");
      const lines = content.split(/\r?\n/);

      for (const line of lines) {
        const match = line.match(/^\s*"([^"]+)":\s*(\{[^}]+\}),?\s*$/);
        if (!match) continue;
        const id = match[1];
        const rawObj = match[2];

        const nameMatch = rawObj.match(/name:\s*"([^"]+)"/);
        const subtitleMatch = rawObj.match(/subtitle:\s*"([^"]+)"/);
        const noticeMatch = rawObj.match(/notice:\s*"([^"]+)"/);
        const obtMatch = rawObj.match(/obtainability:\s*"([^"]+)"/);
        const aliasesMatch = rawObj.match(/aliases:\s*\[(.*?)\]/);

        const formattedName = id
          .replace(/-/g, " ")
          .replace(/\b\w/g, (c) => c.toUpperCase());

        const parsedAliases: string[] = [];
        if (aliasesMatch && aliasesMatch[1]) {
          const rawItems = aliasesMatch[1].split(",");
          for (const item of rawItems) {
            const clean = item.replace(/["']/g, "").trim().toLowerCase();
            if (clean) parsedAliases.push(clean);
          }
        }

        const entry: LocalUnitMeta = {
          id,
          name: nameMatch ? nameMatch[1] : formattedName,
          subtitle: subtitleMatch ? subtitleMatch[1] : "",
          notice: noticeMatch ? noticeMatch[1] : "",
          obtainability: obtMatch ? obtMatch[1] : "UNOB",
          aliases: parsedAliases,
        };

        const lowerId = id.toLowerCase();
        metaMap.set(lowerId, entry);
        aMap.set(lowerId, id);
        for (const alias of parsedAliases) {
          aMap.set(alias, id);
        }
      }
    }
  } catch (err) {
    apiLogger.error({
      route: "/api/unitMeta",
      code: "ASTD-META-001",
      message: "Error parsing local units metadata file",
      error: err,
    });
  }

  localMetaMap = metaMap;
  aliasMap = aMap;
}

function formatUnitValue(row: UnitStateRow | null): string {
  if (!row) return "N/A";
  const vt = (row.value_type || "").toLowerCase();
  const vd = (row.value_display || "").trim();

  if (
    vt === "owner" ||
    vd.toLowerCase().includes("owner") ||
    vd.toLowerCase() === "o/c"
  ) {
    return "Owner's Choice";
  }
  if (vd.length > 0) {
    return vd;
  }
  if (typeof row.value === "number" && row.value > 0) {
    return row.value.toLocaleString("en-US");
  }
  if (typeof row.value_min === "number" && row.value_min > 0) {
    return `${row.value_min.toLocaleString("en-US")}+`;
  }
  return "N/A";
}

function formatRarity(row: UnitStateRow | null): string {
  if (!row || row.rarity == null || Number.isNaN(row.rarity)) return "N/A";
  return String(row.rarity);
}

function formatLiquidity(row: UnitStateRow | null): string {
  if (!row || !row.liquidity) return "Average";
  const trimmed = row.liquidity.trim();
  return trimmed.charAt(0).toUpperCase() + trimmed.slice(1).toLowerCase();
}

function formatStatus(row: UnitStateRow | null): string {
  if (!row || !row.status) return "Stable";
  const clean = row.status.trim().replace(/-/g, " ");
  return clean.replace(/\b\w/g, (c) => c.toUpperCase());
}

function formatTier(row: UnitStateRow | null): string {
  if (!row || !row.tier) return "Unranked";
  return row.tier.trim();
}

function getTierThemeColor(tier: string): string {
  const clean = (tier || "").toUpperCase();
  if (clean === "S") return "#ef4444";
  if (clean === "A") return "#f97316";
  if (clean === "B") return "#eab308";
  if (clean === "C") return "#22c55e";
  if (clean.includes("PURE")) return "#a855f7";
  if (clean.includes("ODD")) return "#ec4899";
  return "#5865F2";
}

export async function GET(request: Request) {
  try {
    initLocalMetadata();

    const url = new URL(request.url);
    let rawSlug = url.searchParams.get("slug") || "";

    if (!rawSlug) {
      const match = url.pathname.match(/\/unit\/(.+)$/);
      if (match) rawSlug = match[1];
    }

    const cleanSlug = decodeURIComponent(rawSlug)
      .trim()
      .toLowerCase()
      .replace(/\/+$/, "")
      .replace(/_/g, "-");

    const baseHtml = getBaseHtml();

    if (!cleanSlug) {
      return new Response(baseHtml, {
        status: 200,
        headers: {
          "Content-Type": "text/html; charset=utf-8",
          "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400",
        },
      });
    }

    let resolvedId = cleanSlug;
    if (aliasMap && aliasMap.has(cleanSlug)) {
      resolvedId = aliasMap.get(cleanSlug)!;
    }

    const cacheKey = resolvedId.toLowerCase();
    const cached = memoryCache.get(cacheKey);
    let dbUnit: UnitStateRow | null = null;
    const localMeta: LocalUnitMeta | null =
      localMetaMap?.get(cacheKey) || null;

    if (cached && Date.now() - cached.cachedAt < CACHE_TTL_MS) {
      dbUnit = cached.data;
    } else {
      const supabase = getSupabase();
      if (supabase) {
        const { data } = await supabase
          .from("unit_current_state")
          .select("*")
          .eq("unit_id", resolvedId)
          .maybeSingle();

        if (data) {
          dbUnit = data as UnitStateRow;
        } else {
          const altSlug = resolvedId.replace(/-/g, "_");
          const { data: altData } = await supabase
            .from("unit_current_state")
            .select("*")
            .eq("unit_id", altSlug)
            .maybeSingle();
          if (altData) {
            dbUnit = altData as UnitStateRow;
          }
        }
      }

      memoryCache.set(cacheKey, {
        data: dbUnit,
        name: localMeta?.name || "",
        subtitle: localMeta?.subtitle || "",
        notice: localMeta?.notice || "",
        obtainability: localMeta?.obtainability || "UNOB",
        cachedAt: Date.now(),
      });
    }

    const formattedFallbackName = resolvedId
      .replace(/-/g, " ")
      .replace(/\b\w/g, (c) => c.toUpperCase());

    const unitName = localMeta?.name || formattedFallbackName;
    const unitSubtitle = localMeta?.subtitle || "";
    const formattedValue = formatUnitValue(dbUnit);
    const formattedRarity = formatRarity(dbUnit);
    const formattedLiquidity = formatLiquidity(dbUnit);
    const formattedStatus = formatStatus(dbUnit);
    const formattedTier = formatTier(dbUnit);
    const themeColor = getTierThemeColor(formattedTier);

    const cleanName = unitName.toLowerCase().replace(/[^a-z0-9]/g, "");
    const cleanSub = unitSubtitle.toLowerCase().replace(/[^a-z0-9]/g, "");
    const shouldIncludeSubtitle =
      unitSubtitle &&
      cleanSub.length > 0 &&
      !cleanName.includes(cleanSub) &&
      !cleanSub.includes(cleanName);

    const subtitlePart = shouldIncludeSubtitle ? ` (${unitSubtitle})` : "";
    const valueTitleSuffix =
      formattedValue === "Owner's Choice"
        ? " - Owner's Choice"
        : ` - ${formattedValue} Value`;

    const pageTitle = `${unitName}${subtitlePart}${valueTitleSuffix} | ASTD Value List`;
    const metaTitle = `${unitName}${subtitlePart}${valueTitleSuffix} | ASTD Value List`;

    let metaDescription = `Value: ${formattedValue} | Rarity: ${formattedRarity} | Liquidity: ${formattedLiquidity} | Tier: ${formattedTier} | Status: ${formattedStatus}.`;

    const noticeText = (dbUnit?.notice || localMeta?.notice || "").trim();
    if (noticeText) {
      const maxNoticeLen = 120;
      const cleanNotice =
        noticeText.length > maxNoticeLen
          ? `${noticeText.slice(0, maxNoticeLen)}...`
          : noticeText;
      metaDescription += ` Notice: ${cleanNotice}`;
    }
    metaDescription +=
      " Check live ASTD trading values, demand, and price history in All Star Tower Defense.";

    const cdnBase =
      process.env.VITE_ASSET_CDN_BASE_URL?.replace(/\/+$/, "") ||
      "https://cdn.jsdelivr.net/gh/NotReiyven/astd-assets@main";
    const unitImage = `${cdnBase}/units/${resolvedId}.webp?v=20261113b`;
    const unitUrl = `https://all-star-vl.vercel.app/unit/${resolvedId}`;

    let customHtml = baseHtml;

    customHtml = customHtml.replace(
      /<title>.*?<\/title>/i,
      `<title>${escapeHtml(pageTitle)}</title>`
    );

    if (/<meta\s+name="title"/i.test(customHtml)) {
      customHtml = customHtml.replace(
        /<meta\s+name="title"\s+content=".*?"\s*\/?>/i,
        `<meta name="title" content="${escapeHtml(metaTitle)}" />`
      );
    }

    if (/<meta\s+name="description"/i.test(customHtml)) {
      customHtml = customHtml.replace(
        /<meta\s+name="description"\s+content=".*?"\s*\/?>/i,
        `<meta name="description" content="${escapeHtml(metaDescription)}" />`
      );
    }

    // Inject Canonical dynamically for unit pages
    if (/<link\s+rel="canonical"/i.test(customHtml)) {
      customHtml = customHtml.replace(
        /<link\s+rel="canonical"\s+href=".*?"\s*\/?>/i,
        `<link rel="canonical" href="${unitUrl}" />`
      );
    } else {
      customHtml = customHtml.replace(
        "</head>",
        `<link rel="canonical" href="${unitUrl}" />\n</head>`
      );
    }

    customHtml = customHtml.replace(
      /<meta\s+property="og:title"\s+content=".*?"\s*\/?>/i,
      `<meta property="og:title" content="${escapeHtml(metaTitle)}" />`
    );
    customHtml = customHtml.replace(
      /<meta\s+property="og:description"\s+content=".*?"\s*\/?>/i,
      `<meta property="og:description" content="${escapeHtml(metaDescription)}" />`
    );
    customHtml = customHtml.replace(
      /<meta\s+property="og:url"\s+content=".*?"\s*\/?>/i,
      `<meta property="og:url" content="${unitUrl}" />`
    );
    customHtml = customHtml.replace(
      /<meta\s+property="og:image"\s+content=".*?"\s*\/?>/i,
      `<meta property="og:image" content="${unitImage}" />`
    );

    customHtml = customHtml.replace(
      /<meta\s+property="twitter:title"\s+content=".*?"\s*\/?>/i,
      `<meta property="twitter:title" content="${escapeHtml(metaTitle)}" />`
    );
    customHtml = customHtml.replace(
      /<meta\s+property="twitter:description"\s+content=".*?"\s*\/?>/i,
      `<meta property="twitter:description" content="${escapeHtml(metaDescription)}" />`
    );
    customHtml = customHtml.replace(
      /<meta\s+property="twitter:url"\s+content=".*?"\s*\/?>/i,
      `<meta property="twitter:url" content="${unitUrl}" />`
    );
    customHtml = customHtml.replace(
      /<meta\s+property="twitter:image"\s+content=".*?"\s*\/?>/i,
      `<meta property="twitter:image" content="${unitImage}" />`
    );

    if (/<meta\s+name="theme-color"/i.test(customHtml)) {
      customHtml = customHtml.replace(
        /<meta\s+name="theme-color"\s+content=".*?"\s*\/?>/i,
        `<meta name="theme-color" content="${themeColor}" />`
      );
    } else {
      customHtml = customHtml.replace(
        "</head>",
        `  <meta name="theme-color" content="${themeColor}" />\n</head>`
      );
    }

    const jsonLd = `
    <!-- Dynamic Unit Profile Schema.org JSON-LD -->
    <script type="application/ld+json">
      {
        "@context": "https://schema.org",
        "@type": "ItemPage",
        "name": "${escapeJson(unitName)}",
        "url": "${unitUrl}",
        "description": "${escapeJson(metaDescription)}",
        "mainEntity": {
          "@type": "Product",
          "name": "${escapeJson(unitName)}",
          "category": "Virtual Game Items",
          "image": "${unitImage}",
          "description": "${escapeJson(metaDescription)}",
          "offers": {
            "@type": "Offer",
            "price": "0",
            "priceCurrency": "USD"
          }
        }
      }
    </script>
`;
    customHtml = customHtml.replace("</head>", `${jsonLd}</head>`);

    // ── SSR visible content ─────────────────────────────────────────────
    // Inject INSIDE <div id="root">. React's createRoot().render() wipes the
    // container on mount, so real users see the app instantly after hydration.
    const quickLinks = [
      { href: "/", label: "Home" },
      { href: "/value-list", label: "Full Value List" },
      { href: "/trading-ads", label: "Trading Ads" },
      { href: "/tutorial", label: "Trading Guide" },
      { href: "/inventory", label: "My Inventory" },
    ];

    const ssrContent = `
<main id="ssr-content" style="padding:32px 24px;max-width:900px;margin:0 auto;font-family:system-ui,-apple-system,sans-serif;color:#e5e7eb;line-height:1.55;">
  <h1 style="font-size:1.9rem;margin:0 0 12px;">${escapeHtml(unitName)}${shouldIncludeSubtitle ? ` <span style="opacity:0.65;font-size:1.15rem;">(${escapeHtml(unitSubtitle)})</span>` : ""} &mdash; ASTD Value &amp; Trading Analytics</h1>
  <p style="margin:0 0 16px;font-size:1.05rem;">Live market data, historical price chart, and trade analysis for <strong>${escapeHtml(unitName)}</strong> in All Star Tower Defense.</p>
  <dl style="display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:14px;margin:20px 0;">
    <div><dt style="font-size:0.75rem;text-transform:uppercase;letter-spacing:0.06em;opacity:0.6;">Current Value</dt><dd style="margin:4px 0 0;font-size:1.15rem;font-weight:600;">${escapeHtml(formattedValue)}</dd></div>
    <div><dt style="font-size:0.75rem;text-transform:uppercase;letter-spacing:0.06em;opacity:0.6;">Rarity</dt><dd style="margin:4px 0 0;font-size:1.15rem;font-weight:600;">${escapeHtml(formattedRarity)}</dd></div>
    <div><dt style="font-size:0.75rem;text-transform:uppercase;letter-spacing:0.06em;opacity:0.6;">Liquidity</dt><dd style="margin:4px 0 0;font-size:1.15rem;font-weight:600;">${escapeHtml(formattedLiquidity)}</dd></div>
    <div><dt style="font-size:0.75rem;text-transform:uppercase;letter-spacing:0.06em;opacity:0.6;">Tier</dt><dd style="margin:4px 0 0;font-size:1.15rem;font-weight:600;">${escapeHtml(formattedTier)}</dd></div>
    <div><dt style="font-size:0.75rem;text-transform:uppercase;letter-spacing:0.06em;opacity:0.6;">Market Status</dt><dd style="margin:4px 0 0;font-size:1.15rem;font-weight:600;">${escapeHtml(formattedStatus)}</dd></div>
  </dl>
  ${noticeText ? `<p style="margin:0 0 16px;padding:12px 14px;background:rgba(255,255,255,0.04);border-left:3px solid #3b82f6;border-radius:4px;"><strong>Market notice:</strong> ${escapeHtml(noticeText)}</p>` : ""}
  <p>Compare <strong>${escapeHtml(unitName)}</strong> with other units, view price history charts, evaluate trade fairness, and manage your inventory using the ASTD Value List.</p>
  <nav aria-label="Site navigation" style="margin-top:28px;padding-top:20px;border-top:1px solid rgba(255,255,255,0.08);font-size:0.95rem;">
    ${quickLinks.map((l) => `<a href="${l.href}" style="color:#3b82f6;margin-right:18px;text-decoration:none;">${l.label}</a>`).join("")}
  </nav>
</main>`;

    // Replace the empty root div (React will wipe this on mount).
    if (customHtml.includes('<div id="root"></div>')) {
      customHtml = customHtml.replace(
        '<div id="root"></div>',
        `<div id="root">${ssrContent}</div>`
      );
    } else {
      // Base HTML may have content in #root already (from our index.html update)
      customHtml = customHtml.replace(
        /<div id="root">([\s\S]*?)<\/div>/,
        `<div id="root">${ssrContent}</div>`
      );
    }

    return new Response(customHtml, {
      status: 200,
      headers: {
        "Content-Type": "text/html; charset=utf-8",
        "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400",
      },
    });
  } catch (error: unknown) {
    apiLogger.error({
      route: "/api/unitMeta",
      code: "ASTD-META-002",
      message: "Unhandled error in unitMeta SSR handler",
      error,
    });
    const fallbackHtml = getBaseHtml();
    return new Response(fallbackHtml, {
      status: 200,
      headers: {
        "Content-Type": "text/html; charset=utf-8",
        "Cache-Control": "public, s-maxage=60, stale-while-revalidate=86400",
      },
    });
  }
}