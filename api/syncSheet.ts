// ================================================
// FILE: api/syncSheet.ts
// ================================================

import { Redis } from "@upstash/redis";
import { Ratelimit } from "@upstash/ratelimit";

import {
  parseSpreadsheet,
  SpreadsheetData,
} from "../_lib/parseSheet.js";

import { toA1Range } from "../_lib/googleSheets.js";
import { apiLogger } from "../_lib/logger.js";

// ================================================
// CONFIGURATION
// ================================================

const RATELIMIT_REQUESTS = 15;
const RATELIMIT_WINDOW = "1 m";

const MEMORY_CACHE_TTL_MS = 15 * 60 * 1000;
const GOOGLE_SHEETS_TIMEOUT_MS = 15_000;

const HTTP_CACHE_HEADER =
  "public, s-maxage=1800, stale-while-revalidate=86400";

const GOOGLE_FIELDS =
  "properties.title,sheets(properties.title,data.rowData.values(formattedValue,effectiveFormat.backgroundColor))";

// ================================================
// RATE LIMITER
// ================================================

let ratelimit: Ratelimit | null = null;

if (
  process.env.UPSTASH_REDIS_REST_URL &&
  process.env.UPSTASH_REDIS_REST_TOKEN
) {
  const redis = new Redis({
    url: process.env.UPSTASH_REDIS_REST_URL,
    token: process.env.UPSTASH_REDIS_REST_TOKEN,
  });

  ratelimit = new Ratelimit({
    redis,
    limiter: Ratelimit.slidingWindow(
      RATELIMIT_REQUESTS,
      RATELIMIT_WINDOW
    ),
  });
}

// Prevent repetitive logging if Upstash is temporarily unavailable
// within the same warm serverless instance.
let rateLimitFailureLogged = false;

// ================================================
// MEMORY CACHE
// ================================================

interface MemoryCacheEntry {
  body: ReturnType<typeof parseSpreadsheet> & {
    lastUpdated: string;
  };
  expiresAt: number;
}

let memoryCache: MemoryCacheEntry | null = null;

// ================================================
// GOOGLE SHEETS RANGE DEFINITIONS
// ================================================

// These titles must match the actual spreadsheet tab names.
// Notice the intentional leading space in " A Tier".

const STANDARD_RANGES = [
  toA1Range("S Tier", "A:I"),
  toA1Range(" A Tier", "A:I"),
  toA1Range("B Tier", "A:I"),
  toA1Range("C Tier", "A:I"),
  toA1Range("Pure Tier", "A:I"),
  toA1Range("Oddities", "A:I"),
  toA1Range("Untiered", "A:I"),

  toA1Range("Home", "A:K"),
  toA1Range("Extra Notices", "A:B"),
  toA1Range("Tutorial", "A:I"),
];

const NEW_UNITS_RANGES = [
  toA1Range("NEW UNITS", "A:I"),

  // Legacy tab-name fallback.
  // The current workbook uses "NEW UNITS".
  toA1Range("NewUnits", "A:I"),
];

// ================================================
// GOOGLE SHEETS URL BUILDER
// ================================================

function buildGoogleSheetsUrl(
  spreadsheetId: string,
  apiKey: string,
  ranges: string[]
): string {
  const params = new URLSearchParams();

  for (const range of ranges) {
    params.append("ranges", range);
  }

  params.set("includeGridData", "true");
  params.set("fields", GOOGLE_FIELDS);
  params.set("key", apiKey);

  return (
    `https://sheets.googleapis.com/v4/spreadsheets/` +
    `${encodeURIComponent(spreadsheetId)}?${params.toString()}`
  );
}

// ================================================
// GOOGLE SHEETS REQUEST
// ================================================

async function requestGoogleSheets(
  spreadsheetId: string,
  apiKey: string,
  ranges: string[]
): Promise<Response> {
  const url = buildGoogleSheetsUrl(
    spreadsheetId,
    apiKey,
    ranges
  );

  return fetch(url, {
    method: "GET",
    signal: AbortSignal.timeout(GOOGLE_SHEETS_TIMEOUT_MS),
  });
}

// ================================================
// GOOGLE SHEETS ERROR HANDLING
// ================================================

async function getGoogleErrorDetails(
  response: Response
): Promise<string> {
  try {
    const body = await response.text();

    return body
      ? body.slice(0, 1200)
      : "Google Sheets did not provide an error response body.";
  } catch {
    return "Unable to read Google Sheets error response.";
  }
}

// ================================================
// GOOGLE SHEETS DATA FETCHING
// ================================================

async function fetchSpreadsheet(
  spreadsheetId: string,
  apiKey: string
): Promise<Response> {
  let response: Response | null = null;

  // First, try the current NEW UNITS tab.
  // Retain the legacy NewUnits fallback for compatibility.
  for (const newUnitsRange of NEW_UNITS_RANGES) {
    const candidateRanges = [
      newUnitsRange,
      ...STANDARD_RANGES,
    ];

    const candidateResponse = await requestGoogleSheets(
      spreadsheetId,
      apiKey,
      candidateRanges
    );

    if (candidateResponse.ok) {
      return candidateResponse;
    }

    response = candidateResponse;
  }

  // If both NEW UNITS alternatives fail, retrieve the
  // standard tabs without requiring a NEW UNITS tab.
  const fallbackResponse = await requestGoogleSheets(
    spreadsheetId,
    apiKey,
    STANDARD_RANGES
  );

  if (fallbackResponse.ok) {
    return fallbackResponse;
  }

  return fallbackResponse ?? response!;
}

// ================================================
// DISCORD ALERTS
// ================================================

async function sendDiscordAlert(message: string): Promise<void> {
  const webhookUrl = process.env.DISCORD_WEBHOOK_URL;

  if (!webhookUrl) return;

  try {
    await fetch(webhookUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        content:
          `**ASTD Value List Alert**\n${message}`.slice(0, 1900),
      }),
      signal: AbortSignal.timeout(5000),
    });
  } catch {
    // Alert delivery must never break the primary endpoint.
  }
}

// ================================================
// HTTP RESPONSE
// ================================================

function jsonResponse(
  statusCode: number,
  body: unknown,
  extraHeaders: Record<string, string> = {}
): Response {
  const allowedOrigin = process.env.URL ?? "";

  const corsHeaders: Record<string, string> = allowedOrigin
    ? {
        "Access-Control-Allow-Origin": allowedOrigin,
        "Access-Control-Allow-Methods": "GET, OPTIONS",
      }
    : {};

  return new Response(JSON.stringify(body), {
    status: statusCode,
    headers: {
      "Content-Type": "application/json",
      ...corsHeaders,
      ...extraHeaders,
    },
  });
}

// ================================================
// OPTIONS
// ================================================

export async function OPTIONS(): Promise<Response> {
  return new Response(null, {
    status: 204,
    headers: {
      ...(process.env.URL
        ? {
            "Access-Control-Allow-Origin": process.env.URL,
            "Access-Control-Allow-Methods": "GET, OPTIONS",
          }
        : {}),
    },
  });
}

// ================================================
// GET /api/syncSheet
// ================================================

export async function GET(request: Request): Promise<Response> {
  // 1. QUERY PARAMETER VALIDATION
  const url = new URL(request.url);

  if (url.searchParams.toString().length > 0) {
    return jsonResponse(400, {
      error: "Query parameters are not allowed.",
    });
  }

  // 2. RATE LIMITING
  //
  // This endpoint provides public, read-only spreadsheet data.
  // We fail closed if the rate limiter is unavailable to avoid
  // allowing unrestricted requests to consume Google API quota.

  if (ratelimit) {
    const ip =
      request.headers.get("x-forwarded-for") || "anonymous";

    try {
      const { success } = await ratelimit.limit(`sync_${ip}`);

      if (!success) {
        return jsonResponse(
          429,
          {
            error:
              "Rate limit exceeded. Please try again in a minute.",
          },
          {
            "Retry-After": "60",
          }
        );
      }

      rateLimitFailureLogged = false;
    } catch (error: unknown) {
      if (!rateLimitFailureLogged) {
        apiLogger.warn({
          route: "/api/syncSheet",
          code: "ASTD-API-002",
          message: "Upstash rate limiter unavailable",
          error,
        });

        rateLimitFailureLogged = true;
      }

      return jsonResponse(
        503,
        {
          error:
            "Request protection is temporarily unavailable. Please retry shortly.",
        },
        {
          "Retry-After": "30",
        }
      );
    }
  }

  // 3. IN-MEMORY CACHE
  //
  // Avoid unnecessary Google Sheets requests on warm
  // serverless instances.

  if (
    memoryCache &&
    Date.now() < memoryCache.expiresAt
  ) {
    return jsonResponse(
      200,
      memoryCache.body,
      {
        "Cache-Control": HTTP_CACHE_HEADER,
      }
    );
  }

  // 4. ENVIRONMENT VALIDATION

  const API_KEY = process.env.GOOGLE_SHEETS_API_KEY;
  const SHEET_ID = process.env.SPREADSHEET_ID;

  if (!API_KEY || !SHEET_ID) {
    apiLogger.error({
      route: "/api/syncSheet",
      code: "ASTD-API-003",
      message:
        "Google Sheets API configuration is incomplete",
    });

    return jsonResponse(500, {
      error: "Server misconfiguration.",
    });
  }

  // 5. FETCH, PARSE AND CACHE

  try {
    const response = await fetchSpreadsheet(
      SHEET_ID,
      API_KEY
    );

    if (!response.ok) {
      const details = await getGoogleErrorDetails(response);

      throw new Error(
        `Google Sheets responded with status ${response.status}. ` +
          `Response: ${details}`
      );
    }

    const data =
      (await response.json()) as SpreadsheetData;

    if (
      !Array.isArray(data.sheets) ||
      data.sheets.length === 0
    ) {
      throw new Error(
        "Google Sheets returned no spreadsheet tabs or grid data."
      );
    }

    const parsed = parseSpreadsheet(data);

    // Never replace a previously valid cache with an empty dataset.
    if (
      !Array.isArray(parsed.units) ||
      parsed.units.length === 0
    ) {
      throw new Error(
        "Spreadsheet parsing completed but returned zero units."
      );
    }

    // 6. LAST UPDATED DETECTION
    //
    // Preserve existing behavior for now.
    // A stronger content fingerprint will be introduced
    // in the caching/freshness phase.

    const firstLog =
      parsed.changelog?.[0] ?? "";

    const unitCount =
      parsed.units.length;

    const isUnchanged =
      memoryCache?.body &&
      memoryCache.body.units?.length === unitCount &&
      memoryCache.body.changelog?.[0] === firstLog;

    const lastUpdated =
      isUnchanged && memoryCache?.body?.lastUpdated
        ? memoryCache.body.lastUpdated
        : new Date().toISOString();

    const payload = {
      ...parsed,
      lastUpdated,
    };

    // 7. UPDATE IN-MEMORY CACHE

    memoryCache = {
      body: payload,
      expiresAt: Date.now() + MEMORY_CACHE_TTL_MS,
    };

    // Database persistence is intentionally separated
    // into api/cronHistory.ts.

    return jsonResponse(
      200,
      payload,
      {
        "Cache-Control": HTTP_CACHE_HEADER,
      }
    );
  } catch (error: unknown) {
    const message =
      error instanceof Error
        ? error.message
        : String(error);

    apiLogger.error({
      route: "/api/syncSheet",
      code: "ASTD-API-001",
      message: "Spreadsheet sync execution failed",
      error,
    });

    await sendDiscordAlert(
      `Sheet sync endpoint failed:\n${message}`
    );

    return jsonResponse(500, {
      error: "Failed to sync sheet data.",
    });
  }
}