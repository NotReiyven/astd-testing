// ================================================
// FILE: api/cronHistory.ts
// ================================================

import { createClient } from "@supabase/supabase-js";

import {
  parseSpreadsheet,
  SpreadsheetData,
  ParsedUnit,
} from "../_lib/parseSheet.js";

import { toA1Range } from "../_lib/googleSheets.js";
import { apiLogger } from "../_lib/logger.js";

// ================================================
// CONFIGURATION
// ================================================

const GOOGLE_SHEETS_TIMEOUT_MS = 15_000;
const DATABASE_CHUNK_SIZE = 500;

const GOOGLE_FIELDS =
  "properties.title,sheets(properties.title,data.rowData.values(formattedValue,effectiveFormat.backgroundColor))";

// ================================================
// TYPES
// ================================================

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
  recorded_at?: string;
}

// ================================================
// GOOGLE SHEETS RANGE DEFINITIONS
// ================================================

const STANDARD_RANGES = [
  toA1Range("S Tier", "A:I"),
  toA1Range(" A Tier", "A:I"),
  toA1Range("B Tier", "A:I"),
  toA1Range("C Tier", "A:I"),
  toA1Range("Pure Tier", "A:I"),
  toA1Range("Oddities", "A:I"),
  toA1Range("Untiered", "A:I"),
];

const NEW_UNITS_RANGES = [
  toA1Range("NEW UNITS", "A:I"),
  toA1Range("NewUnits", "A:I"),
];

// ================================================
// GOOGLE SHEETS REQUEST BUILDER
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

async function requestGoogleSheets(
  spreadsheetId: string,
  apiKey: string,
  ranges: string[]
): Promise<Response> {
  return fetch(
    buildGoogleSheetsUrl(spreadsheetId, apiKey, ranges),
    {
      method: "GET",
      signal: AbortSignal.timeout(
        GOOGLE_SHEETS_TIMEOUT_MS
      ),
    }
  );
}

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
// GOOGLE SHEETS FETCH
// ================================================

async function fetchSheetData(
  spreadsheetId: string,
  apiKey: string
): Promise<Response> {
  // Attempt the current NEW UNITS tab first,
  // followed by the legacy NewUnits alternative.

  for (const newUnitsRange of NEW_UNITS_RANGES) {
    const candidateRanges = [
      newUnitsRange,
      ...STANDARD_RANGES,
    ];

    const response = await requestGoogleSheets(
      spreadsheetId,
      apiKey,
      candidateRanges
    );

    if (response.ok) {
      return response;
    }
  }

  // Fallback without requiring a NEW UNITS tab.
  return requestGoogleSheets(
    spreadsheetId,
    apiKey,
    STANDARD_RANGES
  );
}

// ================================================
// DISCORD NOTIFICATIONS
// ================================================

async function sendDiscordEmbed(embedData: {
  title: string;
  description: string;
  color: number;
  fields?: Array<{
    name: string;
    value: string;
    inline?: boolean;
  }>;
}): Promise<void> {
  const webhookUrl = process.env.DISCORD_WEBHOOK_URL;

  if (!webhookUrl) return;

  try {
    await fetch(webhookUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        embeds: [
          {
            title: embedData.title,
            description: embedData.description,
            color: embedData.color,
            fields: embedData.fields || [],
            timestamp: new Date().toISOString(),
          },
        ],
      }),
      signal: AbortSignal.timeout(5000),
    });
  } catch (error: unknown) {
    apiLogger.warn({
      route: "/api/cronHistory",
      code: "ASTD-CRON-001",
      message: "Failed to send Discord webhook embed",
      error,
    });
  }
}

// ================================================
// HTTP RESPONSE
// ================================================

function jsonResponse(
  status: number,
  body: unknown
): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json",
    },
  });
}

// ================================================
// GET /api/cronHistory
// ================================================

export async function GET(request: Request): Promise<Response> {
  try {
    // --------------------------------------------
    // 1. CRON AUTHENTICATION
    // --------------------------------------------

    const authHeader = request.headers.get("authorization");

    const cronSecret =
      process.env.CRON_SECRET ||
      process.env.SYNC_SECRET;

    if (!cronSecret) {
      return jsonResponse(401, {
        error:
          "Unauthorized - Missing CRON_SECRET or SYNC_SECRET configuration.",
      });
    }

    if (authHeader !== `Bearer ${cronSecret}`) {
      return jsonResponse(401, {
        error: "Unauthorized - Invalid token.",
      });
    }

    // --------------------------------------------
    // 2. ENVIRONMENT VALIDATION
    // --------------------------------------------

    const API_KEY = process.env.GOOGLE_SHEETS_API_KEY;
    const SHEET_ID = process.env.SPREADSHEET_ID;

    const SUPABASE_URL = process.env.VITE_SUPABASE_URL;
    const SUPABASE_KEY =
      process.env.SUPABASE_SERVICE_ROLE_KEY;

    if (
      !API_KEY ||
      !SHEET_ID ||
      !SUPABASE_URL ||
      !SUPABASE_KEY
    ) {
      const message =
        "Missing core environment variables for history sync.";

      await sendDiscordEmbed({
        title: "ASTD Value List Critical Error",
        description: message,
        color: 15158332,
      });

      return jsonResponse(500, {
        error: message,
      });
    }

    const supabase = createClient(
      SUPABASE_URL,
      SUPABASE_KEY,
      {
        auth: {
          persistSession: false,
          autoRefreshToken: false,
        },
      }
    );

    // --------------------------------------------
    // 3. SCHEDULED NOTIFICATIONS
    // --------------------------------------------

    const sendMissedOpportunityNotifications =
      async (): Promise<void> => {
        const yesterday = new Date(
          Date.now() - 86_400_000
        ).toISOString();

        const { data: users, error: usersError } =
          await supabase
            .from("profiles")
            .select("id")
            .gt("view_count", 10)
            .gt("last_viewed_at", yesterday)
            .eq("banner_color", "#121214")
            .eq("bio", "");

        if (usersError) {
          apiLogger.warn({
            route: "/api/cronHistory",
            code: "ASTD-CRON-005",
            message:
              "Failed to retrieve profiles for scheduled notifications",
            error: usersError,
          });

          return;
        }

        if (!users || users.length === 0) {
          return;
        }

        const notifications = users.map((user) => ({
          user_id: user.id,

          // System-generated notifications have no profile actor.
          actor_id: null,

          type: "system",

          message:
            "Your profile was viewed over 10 times today. " +
            "Your banner is still the default. Visit your profile " +
            "to customize it and make a better first impression.",
        }));

        const { error: notificationError } =
          await supabase
            .from("notifications")
            .insert(notifications);

        if (notificationError) {
          apiLogger.warn({
            route: "/api/cronHistory",
            code: "ASTD-CRON-004",
            message:
              "Failed to create scheduled profile notifications",
            error: notificationError,
          });
        }
      };

    // --------------------------------------------
    // 4. RUN INITIAL SCHEDULED OPERATIONS
    // --------------------------------------------

    const retentionCutoffIso = new Date(
      Date.now() - 90 * 24 * 60 * 60 * 1000
    ).toISOString();

    const [
      adPurgeResult,
      bannedUsersResult,
      sheetsResponse,
      _notifyResult,
    ] = await Promise.all([
      supabase
        .from("trading_ads")
        .delete()
        .lt("expires_at", retentionCutoffIso),

      supabase
        .from("profiles")
        .select("id")
        .eq("role", "banned"),

      fetchSheetData(SHEET_ID, API_KEY),

      sendMissedOpportunityNotifications(),
    ]);

    if (adPurgeResult.error) {
      apiLogger.warn({
        route: "/api/cronHistory",
        code: "ASTD-CRON-002",
        message: "Error purging expired ads",
        error: adPurgeResult.error,
      });
    }

    // --------------------------------------------
    // 5. PURGE BANNED USERS' ASSOCIATED DATA
    // --------------------------------------------

    if (
      !bannedUsersResult.error &&
      bannedUsersResult.data &&
      bannedUsersResult.data.length > 0
    ) {
      const bannedIds = bannedUsersResult.data.map(
        (user) => user.id
      );

      const cleanupResults = await Promise.all([
        supabase
          .from("trading_ads")
          .delete()
          .in("user_id", bannedIds),

        supabase
          .from("ad_comments")
          .delete()
          .in("user_id", bannedIds),

        supabase
          .from("user_inventory")
          .delete()
          .in("user_id", bannedIds),

        supabase
          .from("user_wishlist")
          .delete()
          .in("user_id", bannedIds),
      ]);

      cleanupResults.forEach((result, index) => {
        if (result.error) {
          const tableNames = [
            "trading_ads",
            "ad_comments",
            "user_inventory",
            "user_wishlist",
          ];

          apiLogger.warn({
            route: "/api/cronHistory",
            code: "ASTD-CRON-006",
            message:
              `Failed to purge banned user data from ${tableNames[index]}`,
            error: result.error,
          });
        }
      });
    } else if (bannedUsersResult.error) {
      apiLogger.warn({
        route: "/api/cronHistory",
        code: "ASTD-CRON-007",
        message: "Failed to retrieve banned users",
        error: bannedUsersResult.error,
      });
    }

    // --------------------------------------------
    // 6. VALIDATE GOOGLE SHEETS RESPONSE
    // --------------------------------------------

    if (!sheetsResponse.ok) {
      const details = await getGoogleErrorDetails(
        sheetsResponse
      );

      throw new Error(
        `Google Sheets API failed with status ${sheetsResponse.status}. ` +
          `Response: ${details}`
      );
    }

    const data =
      (await sheetsResponse.json()) as SpreadsheetData;

    if (
      !Array.isArray(data.sheets) ||
      data.sheets.length === 0
    ) {
      throw new Error(
        "No grid data returned from Google Sheets API."
      );
    }

    const { units } = parseSpreadsheet(data);

    if (
      !Array.isArray(units) ||
      units.length === 0
    ) {
      return jsonResponse(200, {
        message: "No units parsed.",
      });
    }

    // --------------------------------------------
    // 7. FETCH EXISTING DATABASE STATE
    // --------------------------------------------

    // Existing 1,000-record limit is intentionally preserved
    // for this first repair phase.
    // Proper complete pagination will be handled in Phase 4.

    const {
      data: currentDbState,
      error: fetchError,
    } = await supabase
      .from("unit_current_state")
      .select("*")
      .limit(1000);

    if (fetchError) {
      throw fetchError;
    }

    const currentMap = new Map<string, UnitStateRow>();

    (currentDbState || []).forEach((row) => {
      currentMap.set(row.unit_id, row);
    });

    // --------------------------------------------
    // 8. CALCULATE VALUE DIFFERENCES
    // --------------------------------------------

    const timestamp = new Date().toISOString();

    const snapshotsToInsert: UnitStateRow[] = [];
    const statesToUpsert: UnitStateRow[] = [];
    const valueShifts: string[] = [];

    units.forEach((unit: ParsedUnit) => {
      const dbValue =
        typeof unit.value === "number"
          ? unit.value
          : null;

      const dbValueType =
        typeof unit.value === "number"
          ? "number"
          : typeof unit.value === "string"
            ? unit.value
            : "unknown";

      const dbValueMin = unit.valueMin || null;

      const newState: UnitStateRow = {
        unit_id: unit.id,
        value: dbValue,
        value_type: dbValueType,
        value_display: unit.valueDisplay || null,
        value_min: dbValueMin,
        rarity: unit.rarity,
        liquidity: unit.liquidity || "Average",
        status: unit.status,
        notice: unit.notice || null,
        tier: unit.tier,
      };

      const oldState = currentMap.get(unit.id);

      let hasChanged = false;

      if (!oldState) {
        hasChanged = true;
      } else {
        const oldValueSafe = String(oldState.value);
        const newValueSafe = String(dbValue);

        if (oldValueSafe !== newValueSafe) {
          if (valueShifts.length < 5) {
            valueShifts.push(
              `**${unit.name}**: \`${oldValueSafe}\` ➔ \`${newValueSafe}\``
            );
          }
        }

        if (
          oldValueSafe !== newValueSafe ||
          oldState.value_type !== dbValueType ||
          oldState.value_display !== newState.value_display ||
          Number(oldState.value_min) !== Number(dbValueMin) ||
          Number(oldState.rarity) !== Number(unit.rarity) ||
          oldState.liquidity !== unit.liquidity ||
          oldState.status !== unit.status ||
          oldState.notice !== newState.notice ||
          oldState.tier !== unit.tier
        ) {
          hasChanged = true;
        }
      }

      if (hasChanged) {
        snapshotsToInsert.push({
          ...newState,
          recorded_at: timestamp,
        });

        statesToUpsert.push(newState);
      }
    });

    // --------------------------------------------
    // 9. CHUNKED DATABASE WRITES
    // --------------------------------------------

    if (snapshotsToInsert.length > 0) {
      // Insert historical snapshots first.
      for (
        let i = 0;
        i < snapshotsToInsert.length;
        i += DATABASE_CHUNK_SIZE
      ) {
        const chunk = snapshotsToInsert.slice(
          i,
          i + DATABASE_CHUNK_SIZE
        );

        const { error: snapshotError } =
          await supabase
            .from("unit_value_snapshots")
            .insert(chunk);

        if (snapshotError) {
          throw snapshotError;
        }
      }

      // Update the current unit state.
      for (
        let i = 0;
        i < statesToUpsert.length;
        i += DATABASE_CHUNK_SIZE
      ) {
        const chunk = statesToUpsert.slice(
          i,
          i + DATABASE_CHUNK_SIZE
        );

        const { error: upsertError } =
          await supabase
            .from("unit_current_state")
            .upsert(chunk, {
              onConflict: "unit_id",
            });

        if (upsertError) {
          throw upsertError;
        }
      }
    }

    // --------------------------------------------
    // 10. SUCCESS NOTIFICATION
    // --------------------------------------------

    const embedFields = [
      {
        name: "Total Tracked Units",
        value: `${units.length}`,
        inline: true,
      },
      {
        name: "Updates Detected",
        value: `${snapshotsToInsert.length}`,
        inline: true,
      },
    ];

    if (valueShifts.length > 0) {
      embedFields.push({
        name: "Notable Value Shifts",
        value:
          valueShifts.join("\n") +
          (valueShifts.length === 5
            ? "\n_(and more...)_"
            : ""),
        inline: false,
      });
    }

    await sendDiscordEmbed({
      title: "ASTD Value List Autonomous Sync",
      description:
        "Successfully processed live spreadsheet state and purged expired database ads.",
      color: 3066993,
      fields: embedFields,
    });

    return jsonResponse(200, {
      message: "OK",
    });
  } catch (error: unknown) {
    // --------------------------------------------
    // 11. ERROR HANDLING
    // --------------------------------------------

    const errorDetails =
      error instanceof Error
        ? error.message
        : String(error);

    apiLogger.error({
      route: "/api/cronHistory",
      code: "ASTD-CRON-003",
      message: "Autonomous cron sync execution failed",
      error,
    });

    await sendDiscordEmbed({
      title: "ASTD Value List Critical Crash",
      description:
        `\`\`\`\n${errorDetails.slice(0, 1500)}\n\`\`\``,
      color: 15158332,
    });

    return jsonResponse(500, {
      error:
        "An internal error occurred. Check server logs for details.",
    });
  }
}