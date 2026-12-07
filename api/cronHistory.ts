import { createClient } from "@supabase/supabase-js";
import { parseSpreadsheet, SpreadsheetData, ParsedUnit } from "../_lib/parseSheet.js";
import { apiLogger } from "../_lib/logger.js";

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

async function sendDiscordEmbed(embedData: { title: string; description: string; color: number; fields?: any[] }) {
  const webhookUrl = process.env.DISCORD_WEBHOOK_URL;
  if (!webhookUrl) return;
  try {
    await fetch(webhookUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        embeds: [{
          title: embedData.title,
          description: embedData.description,
          color: embedData.color,
          fields: embedData.fields || [],
          timestamp: new Date().toISOString()
        }]
      })
    });
  } catch (err) {
    apiLogger.error({
      route: "/api/cronHistory",
      code: "ASTD-CRON-001",
      message: "Failed to send Discord webhook embed",
      error: err,
    });
  }
}

export async function GET(request: Request) {
  try {
    const authHeader = request.headers.get('authorization');
    
    const cronSecret = process.env.CRON_SECRET || process.env.SYNC_SECRET;
    if (!cronSecret) {
      return new Response(JSON.stringify({ error: "Unauthorized - Missing CRON_SECRET or SYNC_SECRET configuration" }), { status: 401, headers: { "Content-Type": "application/json" } });
    }
    
    if (authHeader !== `Bearer ${cronSecret}`) {
      return new Response(JSON.stringify({ error: "Unauthorized - Invalid token" }), { status: 401, headers: { "Content-Type": "application/json" } });
    }

    const API_KEY = process.env.GOOGLE_SHEETS_API_KEY;
    const SHEET_ID = process.env.SPREADSHEET_ID;
    const SUPABASE_URL = process.env.VITE_SUPABASE_URL;
    const SUPABASE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;

    if (!API_KEY || !SHEET_ID || !SUPABASE_URL || !SUPABASE_KEY) {
      const msg = "Missing core environment variables for history sync.";
      await sendDiscordEmbed({
        title: "ASTD Value List Critical Error",
        description: msg,
        color: 15158332 // Red
      });
      return new Response(JSON.stringify({ error: msg }), { status: 500, headers: { "Content-Type": "application/json" } });
    }

    const supabase = createClient(SUPABASE_URL, SUPABASE_KEY);

    // 1. RUN CLEANUP, NOTIFICATIONS AND SHEET FETCH CONCURRENTLY
    const standardRanges = [
      "S Tier!A:I", "A Tier!A:I", "B Tier!A:I", "C Tier!A:I", 
      "Pure Tier!A:I", "Oddities!A:I", "Untiered!A:I"
    ];
    const newUnitsRanges = ["'NEW UNITS'!A:I", "NewUnits!A:I"];
    const fields = encodeURIComponent(
      "properties.title,sheets(properties.title,data.rowData.values(formattedValue,effectiveFormat.backgroundColor))"
    );

    const fetchSheetData = async (): Promise<Response> => {
      for (const newRange of newUnitsRanges) {
        const candidateRanges = [newRange, ...standardRanges];
        const batch = candidateRanges.map((r) => `ranges=${encodeURIComponent(r)}`).join("&");
        const url = `https://sheets.googleapis.com/v4/spreadsheets/${SHEET_ID}?${batch}&includeGridData=true&fields=${fields}&key=${API_KEY}`;
        const res = await fetch(url);
        if (res.ok) return res;
      }
      const fallbackBatch = standardRanges.map((r) => `ranges=${encodeURIComponent(r)}`).join("&");
      const fallbackUrl = `https://sheets.googleapis.com/v4/spreadsheets/${SHEET_ID}?${fallbackBatch}&includeGridData=true&fields=${fields}&key=${API_KEY}`;
      return fetch(fallbackUrl);
    };

    const sendMissedOpportunityNotifications = async () => {
      const yesterday = new Date(Date.now() - 86400000).toISOString();
      const { data: users } = await supabase
        .from("profiles")
        .select("id")
        .gt("view_count", 10)
        .gt("last_viewed_at", yesterday)
        .eq("banner_color", "#121214")
        .eq("bio", "");

      if (!users || users.length === 0) return;

      const notifications = users.map((u: any) => ({
        user_id: u.id,
        // actor_id is a nullable UUID foreign key to profiles. System-generated
        // notifications therefore use NULL rather than the invalid string "system".
        actor_id: null,
        type: "system",
        message: "Your profile was viewed over 10 times today. Your banner is still the default. Visit your profile to customize it and make a better first impression.",
      }));

      const { error: notificationError } = await supabase
        .from("notifications")
        .insert(notifications);

      if (notificationError) {
        apiLogger.warn({
          route: "/api/cronHistory",
          code: "ASTD-CRON-004",
          message: "Failed to create scheduled profile notifications",
          error: notificationError,
        });
      }
    };

    const retentionCutoffIso = new Date(Date.now() - 90 * 24 * 60 * 60 * 1000).toISOString();
    
    const [adPurgeResult, bannedUsersResult, sheetsResponse, _notifyResult] = await Promise.all([
      supabase.from('trading_ads').delete().lt('expires_at', retentionCutoffIso),
      supabase.from('profiles').select('id').eq('role', 'banned'),
      fetchSheetData(),
      sendMissedOpportunityNotifications()
    ]);

    if (adPurgeResult.error) {
      apiLogger.warn({
        route: "/api/cronHistory",
        code: "ASTD-CRON-002",
        message: "Error purging expired ads",
        error: adPurgeResult.error,
      });
    }

    // If there are banned users, purge their assets
    if (!bannedUsersResult.error && bannedUsersResult.data && bannedUsersResult.data.length > 0) {
      const bannedIds = bannedUsersResult.data.map(b => b.id);
      await Promise.all([
        supabase.from('trading_ads').delete().in('user_id', bannedIds),
        supabase.from('ad_comments').delete().in('user_id', bannedIds),
        supabase.from('user_inventory').delete().in('user_id', bannedIds),
        supabase.from('user_wishlist').delete().in('user_id', bannedIds)
      ]);
    }

    // 2. PARSE GOOGLE SHEETS DATA
    if (!sheetsResponse.ok) {
      throw new Error(`Google Sheets API failed with status ${sheetsResponse.status}`);
    }
    const data = (await sheetsResponse.json()) as SpreadsheetData;
    if (!data.sheets) throw new Error("No grid data returned from Google Sheets API");

    const { units } = parseSpreadsheet(data);
    if (!units || units.length === 0) return new Response(JSON.stringify({ message: "No units parsed" }), { status: 200, headers: { "Content-Type": "application/json" } });

    // 3. FETCH EXISTING DB STATE
    const { data: currentDbState, error: fetchError } = await supabase
      .from('unit_current_state')
      .select('*')
      .limit(1000);

    if (fetchError) throw fetchError;

    const currentMap = new Map<string, UnitStateRow>();
    (currentDbState || []).forEach(row => currentMap.set(row.unit_id, row));

    const timestamp = new Date().toISOString();
    const snapshotsToInsert: UnitStateRow[] = [];
    const statesToUpsert: UnitStateRow[] = [];
    const valueShifts: string[] = [];

    // 4. CALCULATE DIFFS
    units.forEach((u: ParsedUnit) => {
      const dbValue = typeof u.value === 'number' ? u.value : null;
      const dbValueType = typeof u.value === 'number' ? 'number' : typeof u.value === 'string' ? u.value : 'unknown';
      const dbValueMin = u.valueMin || null;

      const newState: UnitStateRow = {
        unit_id: u.id,
        value: dbValue,
        value_type: dbValueType,
        value_display: u.valueDisplay || null,
        value_min: dbValueMin,
        rarity: u.rarity,
        liquidity: u.liquidity || 'Average',
        status: u.status,
        notice: u.notice || null,
        tier: u.tier
      };

      const oldState = currentMap.get(u.id);

      let hasChanged = false;
      if (!oldState) {
        hasChanged = true;
      } else {
        const oldValSafe = String(oldState.value);
        const newValSafe = String(dbValue);

        if (oldValSafe !== newValSafe) {
          if (valueShifts.length < 5) {
            valueShifts.push(`**${u.name}**: \`${oldValSafe}\` ➔ \`${newValSafe}\``);
          }
        }

        if (
          oldValSafe !== newValSafe ||
          oldState.value_type !== dbValueType ||
          oldState.value_display !== newState.value_display ||
          Number(oldState.value_min) !== Number(dbValueMin) ||
          Number(oldState.rarity) !== Number(u.rarity) ||
          oldState.liquidity !== u.liquidity ||
          oldState.status !== u.status ||
          oldState.notice !== newState.notice ||
          oldState.tier !== u.tier
        ) {
          hasChanged = true;
        }
      }

      if (hasChanged) {
        snapshotsToInsert.push({ ...newState, recorded_at: timestamp });
        statesToUpsert.push(newState);
      }
    });

    // 5. CHUNKED DATABASE WRITES
    if (snapshotsToInsert.length > 0) {
      const CHUNK_SIZE = 500;
      
      for (let i = 0; i < snapshotsToInsert.length; i += CHUNK_SIZE) {
        const snapChunk = snapshotsToInsert.slice(i, i + CHUNK_SIZE);
        const { error: snapErr } = await supabase.from('unit_value_snapshots').insert(snapChunk);
        if (snapErr) throw snapErr;
      }

      for (let i = 0; i < statesToUpsert.length; i += CHUNK_SIZE) {
        const stateChunk = statesToUpsert.slice(i, i + CHUNK_SIZE);
        const { error: upsertErr } = await supabase.from('unit_current_state').upsert(stateChunk, { onConflict: 'unit_id' });
        if (upsertErr) throw upsertErr;
      }
    }

    const embedFields = [
      { name: "Total Tracked Units", value: `${units.length}`, inline: true },
      { name: "Updates Detected", value: `${snapshotsToInsert.length}`, inline: true }
    ];

    if (valueShifts.length > 0) {
      embedFields.push({
        name: "Notable Value Shifts",
        value: valueShifts.join("\n") + (valueShifts.length === 5 ? "\n_(and more...)_" : ""),
        inline: false
      });
    }

    await sendDiscordEmbed({
      title: "ASTD Value List Autonomous Sync",
      description: "Successfully processed live spreadsheet state and purged expired database ads.",
      color: 3066993,
      fields: embedFields
    });

    return new Response(JSON.stringify({ message: "OK" }), { status: 200, headers: { "Content-Type": "application/json" } });
  } catch (error: unknown) {
    const errorDetails = error instanceof Error ? error.message : String(error);
    apiLogger.error({
      route: "/api/cronHistory",
      code: "ASTD-CRON-003",
      message: "Autonomous cron sync execution failed",
      error,
    });
    await sendDiscordEmbed({
      title: "ASTD Value List Critical Crash",
      description: `\`\`\`${errorDetails}\`\`\``,
      color: 15158332
    });
    return new Response(JSON.stringify({ error: "An internal error occurred. Check server logs for details." }), { status: 500, headers: { "Content-Type": "application/json" } });
  }
}
