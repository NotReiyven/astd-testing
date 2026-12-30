import { createClient, type SupabaseClient } from "@supabase/supabase-js";

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;

let circuitOpenUntil = 0;
let consecutiveProjectFailures = 0;
let activeRefreshPromise: Promise<string | null> | null = null;
let lastSessionExpiryDispatchedAt = 0;

export function isSupabaseCircuitOpen(): boolean {
  return Date.now() < circuitOpenUntil;
}

export function clearSupabaseLocalAuthTokens(): void {
  if (typeof window === "undefined") return;
  try {
    for (const key of Object.keys(localStorage)) {
      if (key.startsWith("sb-")) {
        localStorage.removeItem(key);
      }
    }
  } catch {
    // Ignore storage access errors
  }
}

function isJwtExpired(token: string): boolean {
  try {
    const parts = token.split(".");
    if (parts.length !== 3) return true;
    const base64 = parts[1].replace(/-/g, "+").replace(/_/g, "/");
    const padded = base64.padEnd(Math.ceil(base64.length / 4) * 4, "=");
    const payload = JSON.parse(atob(padded)) as { exp?: unknown };
    if (typeof payload.exp !== "number") return false;
    return payload.exp * 1000 <= Date.now() + 5_000;
  } catch {
    return true;
  }
}

function extractBearerToken(
  input: RequestInfo | URL,
  init?: RequestInit
): string | null {
  try {
    const headers = new Headers(
      init?.headers ?? (input instanceof Request ? input.headers : undefined)
    );
    const auth = headers.get("Authorization") || headers.get("authorization");
    if (!auth) return null;
    const match = auth.match(/^Bearer\s+(.+)$/i);
    return match ? match[1].trim() : null;
  } catch {
    return null;
  }
}

function buildHeadersWithToken(
  input: RequestInfo | URL,
  init: RequestInit | undefined,
  token: string
): Headers {
  const headers = new Headers(
    init?.headers ?? (input instanceof Request ? input.headers : undefined)
  );
  headers.set("Authorization", `Bearer ${token}`);
  if (supabaseAnonKey) {
    headers.set("apikey", supabaseAnonKey);
  }
  return headers;
}

function tripProjectCircuitBreaker(status: number): void {
  consecutiveProjectFailures += 1;
  const backoffMs = Math.min(
    30_000 * 2 ** (consecutiveProjectFailures - 1),
    120_000
  );
  circuitOpenUntil = Date.now() + backoffMs;
  if (typeof window !== "undefined") {
    window.dispatchEvent(
      new CustomEvent("supabase-project-restricted", {
        detail: { status, retryAfterMs: backoffMs },
      })
    );
  }
}

function notifyExpiredSessionOnce(client: SupabaseClient): void {
  clearSupabaseLocalAuthTokens();
  void client.auth.signOut({ scope: "local" }).catch(() => {});
  const now = Date.now();
  if (
    typeof window !== "undefined" &&
    now - lastSessionExpiryDispatchedAt > 10_000
  ) {
    lastSessionExpiryDispatchedAt = now;
    window.dispatchEvent(new CustomEvent("supabase-session-expired"));
  }
}

let clientRef: SupabaseClient | null = null;

async function refreshSessionSingleFlight(
  staleToken: string
): Promise<string | null> {
  if (!clientRef) return null;
  if (!activeRefreshPromise) {
    const client = clientRef;
    activeRefreshPromise = (async () => {
      try {
        const { data, error } = await client.auth.refreshSession();
        const nextToken = data.session?.access_token ?? null;
        if (!error && nextToken && nextToken !== staleToken) {
          return nextToken;
        }
        return null;
      } catch {
        return null;
      } finally {
        activeRefreshPromise = null;
      }
    })();
  }
  return activeRefreshPromise;
}

const guardedSupabaseFetch: typeof fetch = async (input, init) => {
  const urlStr =
    typeof input === "string"
      ? input
      : input instanceof URL
        ? input.toString()
        : input.url;

  const isRestRequest = urlStr.includes("/rest/v1/");
  if (!isRestRequest) {
    return fetch(input, init);
  }

  if (Date.now() < circuitOpenUntil) {
    return new Response(
      JSON.stringify({
        code: "SUPABASE_CIRCUIT_OPEN",
        message: "Database temporarily unavailable; backing off requests.",
      }),
      {
        status: 503,
        statusText: "Service Unavailable",
        headers: { "Content-Type": "application/json" },
      }
    );
  }

  const response = await fetch(input, init);

  if (response.ok) {
    if (consecutiveProjectFailures > 0) {
      consecutiveProjectFailures = 0;
      circuitOpenUntil = 0;
    }
    return response;
  }

  if (response.status !== 401 && response.status !== 402) {
    return response;
  }

  const usedToken = extractBearerToken(input, init);
  const isAnonToken = !usedToken || usedToken === supabaseAnonKey;

  // If even the project's publishable key fails with 401/402 (e.g. quota restriction),
  // open the circuit breaker immediately so the client stops spamming PostgREST.
  if (isAnonToken || response.status === 402) {
    tripProjectCircuitBreaker(response.status);
    return response;
  }

  const method = (
    init?.method ??
    (input instanceof Request ? input.method : "GET")
  ).toUpperCase();
  const canReplayBody = !(input instanceof Request && input.bodyUsed);

  // Try a single-flight token refresh first
  const freshToken = await refreshSessionSingleFlight(usedToken);
  if (freshToken && canReplayBody) {
    const retryHeaders = buildHeadersWithToken(input, init, freshToken);
    const retryRes = await fetch(input, { ...init, headers: retryHeaders });
    if (retryRes.ok) {
      consecutiveProjectFailures = 0;
      circuitOpenUntil = 0;
      return retryRes;
    }
    if (retryRes.status === 402) {
      tripProjectCircuitBreaker(retryRes.status);
      return retryRes;
    }
  }

  // Distinguish an expired/revoked user JWT from a project-wide 401 restriction
  const tokenActuallyExpired = isJwtExpired(usedToken);
  if ((method === "GET" || method === "HEAD") && supabaseAnonKey && canReplayBody) {
    const anonHeaders = buildHeadersWithToken(input, init, supabaseAnonKey);
    const anonRes = await fetch(input, { ...init, headers: anonHeaders });

    if (anonRes.status === 401 || anonRes.status === 402) {
      // Project itself rejected the anon key too -> quota/project restriction, not just user session
      tripProjectCircuitBreaker(anonRes.status);
      if (tokenActuallyExpired && clientRef) {
        notifyExpiredSessionOnce(clientRef);
      }
      return anonRes;
    }

    // Anon key succeeded (or returned normal RLS 403/200), meaning the user's JWT specifically died
    if (clientRef) {
      notifyExpiredSessionOnce(clientRef);
    }
    return anonRes;
  }

  if (tokenActuallyExpired && clientRef) {
    notifyExpiredSessionOnce(clientRef);
  }

  return response;
};

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true,
  },
  global: {
    fetch: guardedSupabaseFetch,
    headers: {
      "X-Content-Type-Options": "nosniff",
    },
  },
});

clientRef = supabase;
