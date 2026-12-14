import { supabase } from "@/integrations/supabase/client";
import { MT5_GATEWAY_BASE, preserveOrderStops, validateConnection, type MT5Account, type MT5AppIdentity, type MT5ConnectionInput } from "./mt5-contract";

export class MT5GatewayError extends Error {
  readonly status: number;
  readonly code: string | null;
  readonly requestId: string | null;

  constructor(status: number, message: string, code: string | null = null, requestId: string | null = null) {
    super(message);
    this.name = "MT5GatewayError";
    this.status = status;
    this.code = code;
    this.requestId = requestId;
  }
}

export function isMT5SessionExpired(error: unknown) {
  if (error instanceof MT5GatewayError) return error.status === 401 || error.status === 403;
  return error instanceof Error && /MT5 gateway \((401|403)\)|different account|mismatch/i.test(error.message);
}
export function isMT5Disconnected(error: unknown) {
  if (error instanceof MT5GatewayError && (error.status === 409 || error.code === "ACCOUNT_ALREADY_REGISTERED")) return true;
  return error instanceof Error && /MT5 gateway \(409\)|MT5 account is disconnected|worker is offline|manual reconnect/i.test(error.message);
}
export function isMT5TemporaryUnavailable(error: unknown) {
  if (error instanceof MT5GatewayError) return error.status === 503;
  return error instanceof Error && /MT5 gateway \(503\)/.test(error.message);
}
export function matchesMT5Identity(account: { login: number; server: string }, login: number, server: string) {
  return account.login === login && account.server.trim().toLowerCase() === server.trim().toLowerCase();
}
export function findSavedMT5Account<T extends { login: number; server: string }>(accounts: readonly T[], login: number, server: string) {
  return accounts.find(account => matchesMT5Identity(account, login, server));
}

export function createMT5Service(request: typeof fetch = fetch, options: { retryReadFailures?: boolean } = {}) {
  async function gatewayOnline() {
    try {
      const url = new URL(MT5_GATEWAY_BASE);
      url.searchParams.set("a", "health");
      const response = await request(url.toString(), {
        headers: { Accept: "application/json" },
        signal: AbortSignal.timeout(10000),
        redirect: "error",
        credentials: "omit"
      });
      const data = await response.json().catch(() => null);
      return response.ok && data?.gateway_reachable === true;
    } catch { return false; }
  }

  async function call(action: "link" | "reconnect" | "proxy" | "health", path?: string, token?: string, method = "GET", body?: unknown) {
    const url = new URL(MT5_GATEWAY_BASE);
    url.searchParams.set("a", action);
    if (path) url.searchParams.set("p", path);

    const headers = new Headers({ Accept: "application/json" });
    if (body !== undefined) headers.set("Content-Type", "application/json");
    if (token) headers.set("X-MT5-Token", token);

    // Customer identity is verified by PHP against Supabase Auth on every protected request.
    if (action !== "health") {
      const { data, error } = await supabase.auth.getSession();
      if (error || !data.session?.access_token) {
        throw new MT5GatewayError(401, "Your sign-in session has expired. Sign in again before using MT5.");
      }
      headers.set("Authorization", `Bearer ${data.session.access_token}`);
    }

    let response: Response;
    try {
      const send = () => request(url.toString(), {
        method, headers,
        body: body === undefined ? undefined : JSON.stringify(body),
        signal: AbortSignal.timeout(action === "link" || action === "reconnect" ? 200000 : 30000),
        redirect: "error",
        credentials: "omit"
      });
      try { response = await send(); }
      catch (error) {
        if (!options.retryReadFailures || action !== "proxy" || method !== "GET" || !(error instanceof TypeError)) throw error;
        await new Promise(resolve => setTimeout(resolve, 500));
        response = await send();
      }
    } catch (error) {
      if (typeof window === "undefined") {
        const cause = error instanceof Error ? error.cause : undefined;
        const code = cause && typeof cause === "object" && "code" in cause ? String(cause.code).replace(/[^A-Z0-9_]/g, "").slice(0, 64) : "unknown";
        console.error("MT5 gateway transport failure", { action, method, kind: error instanceof Error ? error.name : "unknown", code });
      }
      if (error instanceof Error && (error.name === "TimeoutError" || error.name === "AbortError")) throw new Error("MT5 gateway connection timed out. Try again and check the trading server.");
      if (action === "link" && await gatewayOnline()) throw new Error("The MT5 gateway is online, but the broker login did not finish in time. The MT5 terminal may be starting slowly; try Connect again in a minute.");
      if (typeof window === "undefined") throw new Error("The robot server could not reach the MT5 gateway. Server trading was not confirmed. Try again shortly.");
      throw new Error("Cannot reach the MT5 gateway. Check your internet connection and the gateway service.");
    }