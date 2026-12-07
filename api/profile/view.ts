import { createHash } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { Redis } from "@upstash/redis";
import { apiLogger } from "../../_lib/logger.js";

export const config = {
  maxDuration: 10,
};

const redisUrl = process.env.UPSTASH_REDIS_REST_URL;
const redisToken = process.env.UPSTASH_REDIS_REST_TOKEN;
const redis =
  redisUrl && redisToken
    ? new Redis({ url: redisUrl, token: redisToken })
    : null;

const supabaseUrl = process.env.VITE_SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const VIEW_LIMIT_SECONDS = 86_400;

function jsonResponse(
  body: Record<string, unknown>,
  status = 200
): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
    },
  });
}

async function releaseRateLimitReservation(key: string): Promise<void> {
  if (!redis) return;

  try {
    await redis.del(key);
  } catch (error) {
    apiLogger.warn({
      route: "/api/profile/view",
      code: "ASTD-VIEW-002",
      message: "Could not release the view rate-limit reservation after a failed database update",
      error,
    });
  }
}

export async function POST(request: Request) {
  if (!supabaseUrl || !serviceKey) {
    return jsonResponse({ error: "Missing server configuration" }, 500);
  }

  // View counters are intentionally fail-closed. Without Redis, the endpoint
  // would become an unrestricted service-role write endpoint.
  if (!redis) {
    return jsonResponse({ error: "View rate limiting is unavailable" }, 503);
  }

  let reservedRedisKey: string | null = null;

  try {
    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return jsonResponse({ error: "Request body must be valid JSON" }, 400);
    }

    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return jsonResponse({ error: "Invalid request body" }, 400);
    }

    const payload = body as {
      targetUserId?: unknown;
      type?: unknown;
      sourceUnitId?: unknown;
    };

    const { targetUserId, type, sourceUnitId } = payload;

    if (typeof targetUserId !== "string" || !UUID_PATTERN.test(targetUserId)) {
      return jsonResponse({ error: "A valid targetUserId is required" }, 400);
    }

    if (type !== "profile" && type !== "vault") {
      return jsonResponse({ error: "type must be profile or vault" }, 400);
    }

    let normalizedUnitId: string | null = null;
    if (type === "vault" && sourceUnitId !== undefined && sourceUnitId !== null) {
      if (typeof sourceUnitId !== "string") {
        return jsonResponse({ error: "sourceUnitId must be a string" }, 400);
      }

      normalizedUnitId = sourceUnitId.trim() || null;
      if (normalizedUnitId && normalizedUnitId.length > 128) {
        return jsonResponse({ error: "sourceUnitId is too long" }, 400);
      }
    }

    // Use the final address in the forwarded chain, rather than the first
    // client-supplied value, when a proxy appends its forwarding information.
    const forwardedFor = request.headers.get("x-forwarded-for");
    const forwardedAddresses = forwardedFor
      ?.split(",")
      .map((value) => value.trim())
      .filter(Boolean);
    const ip =
      request.headers.get("x-real-ip")?.trim() ||
      forwardedAddresses?.[forwardedAddresses.length - 1] ||
      null;

    if (!ip || ip.length > 128) {
      return jsonResponse({ error: "Could not identify the request source for rate limiting" }, 503);
    }

    // Hash the rate-limit dimensions so raw IP addresses and unit IDs are not
    // exposed in Redis key names.
    const rateLimitDimensions = [
      ip,
      type,
      targetUserId,
      type === "vault" ? normalizedUnitId ?? "any" : "any",
    ].join("|");
    const keyDigest = createHash("sha256")
      .update(rateLimitDimensions)
      .digest("hex");
    const redisKey = `view:v1:${keyDigest}`;

    // One count per source IP, target, view type, and (for Vault) unit per 24h.
    const isNewView = await redis.set(redisKey, "1", {
      nx: true,
      ex: VIEW_LIMIT_SECONDS,
    });

    if (!isNewView) {
      return jsonResponse({ success: true, counted: false });
    }

    // Only release the key on failure after this request successfully created it.
    reservedRedisKey = redisKey;

    const supabase = createClient(supabaseUrl, serviceKey);

    if (type === "profile") {
      const { error } = await supabase.rpc("increment_profile_view", {
        target_id: targetUserId,
      });

      if (error) throw error;
    } else {
      const { error } = await supabase.rpc("increment_vault_view", {
        target_id: targetUserId,
        unit_id: normalizedUnitId,
      });

      if (error) throw error;
    }

    // The reservation must remain in Redis after a successful database update.
    reservedRedisKey = null;
    return jsonResponse({ success: true, counted: true });
  } catch (error) {
    if (reservedRedisKey) {
      await releaseRateLimitReservation(reservedRedisKey);
    }

    apiLogger.error({
      route: "/api/profile/view",
      code: "ASTD-VIEW-001",
      message: "Failed to record view",
      error,
    });

    return jsonResponse({ error: "Internal error" }, 500);
  }
}