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
  // A host timeout page lacks CORS headers, so the browser reports it as a network error; probe health to tell them apart.
  async function gatewayOnline() {
    try {
      const url = new URL(MT5_GATEWAY_BASE);
      url.searchParams.set("a", "health");
      const response = await request(url.toString(), { headers: { Accept: "application/json" }, signal: AbortSignal.timeout(10000), redirect: "error", credentials: "omit" });
      const data = await response.json().catch(() => null);
      return response.ok && data?.gateway_reachable === true;
    } catch {
      return false;
    }
  }
  async function call(action: "link" | "reconnect" | "proxy" | "health", path?: string, token?: string, method = "GET", body?: unknown) {
    const url = new URL(MT5_GATEWAY_BASE);
    url.searchParams.set("a", action);
    if (path) url.searchParams.set("p", path);
    const headers = new Headers({ Accept: "application/json" });
    if (body !== undefined) headers.set("Content-Type", "application/json");
    if (token) headers.set("X-MT5-Token", token);
    let response: Response;
    try {
      const send = () => request(url.toString(), { method, headers, body: body === undefined ? undefined : JSON.stringify(body), signal: AbortSignal.timeout(action === "link" || action === "reconnect" ? 200000 : 30000), redirect: "error", credentials: "omit" });
      try { response = await send(); }
      catch (error) {
        // Only opted-in read requests can recover; never replay a trading write or login.
        if (!options.retryReadFailures || action !== "proxy" || method !== "GET" || !(error instanceof TypeError)) throw error;
        await new Promise(resolve => setTimeout(resolve, 500));
        response = await send();
      }
    } catch (error) {
      if (typeof window === "undefined") {
        const cause = error instanceof Error ? error.cause : undefined;
        const code = cause && typeof cause === "object" && "code" in cause ? String(cause.code).replace(/[^A-Z0-9_]/g, "").slice(0, 64) : "unknown";
        // Never log URLs, headers, tokens, bodies or an upstream error's free-form message.
        console.error("MT5 gateway transport failure", { action, method, kind: error instanceof Error ? error.name : "unknown", code });
      }
      if (error instanceof Error && (error.name === "TimeoutError" || error.name === "AbortError")) throw new Error("MT5 gateway connection timed out. Try again and check the trading server.");
      if (action === "link" && await gatewayOnline()) throw new Error("The MT5 gateway is online, but the broker login did not finish in time. The MT5 terminal on the gateway server is starting slowly or stuck; try Connect again in a minute.");
      if (typeof window === "undefined") throw new Error("The robot server could not reach the MT5 gateway. Your app connection may still work; server trading was not confirmed. Try again shortly.");
      throw new Error("Cannot reach the MT5 gateway. Check your internet connection; the gateway must also allow this app's website address in mt5_config.php allowed_origins.");
    }
    const rawResponse = await response.text().catch(() => "");
    let data: any = null;
    try { data = rawResponse ? JSON.parse(rawResponse) : null; } catch { /* Error pages are not exposed as account data. */ }
    if (!response.ok) {
      const detail = data?.detail;
      const message = typeof detail === "string" ? detail : typeof detail?.comment === "string" ? detail.comment : `Gateway request failed (${response.status}).`;
      // Preserve broker detail without reflecting credentials into the UI.
      const safeMessage = [token, typeof body === "object" && body !== null && "password" in body ? String(body.password) : undefined].reduce<string>((text, secret) => secret ? text.split(secret).join("[redacted]") : text, message);
      const code = typeof data?.code === "string" && /^[A-Z0-9_]{1,64}$/.test(data.code) ? data.code : null;
      const requestId = response.headers.get("X-MT5-Proxy-Request-ID");
      if (response.status === 404) {
        if (action === "proxy" && await gatewayOnline()) throw new MT5GatewayError(404, "MT5 gateway (404): The gateway is online, but this saved session or account endpoint is unavailable. Retry the existing account recovery; do not link a replacement.");
        throw new Error("MT5 gateway (404): The gateway URL is unavailable. Check the PHP gateway hosting.");
      }
      const diagnostic = response.status === 505
        ? requestId ? ` Diagnostic reference: ${requestId}.` : " Save the time of this error so the hosting team can trace the upstream response."
        : "";
      throw new MT5GatewayError(response.status, `MT5 gateway (${response.status})${code ? ` ${code}` : ""}: ${safeMessage}${diagnostic}`, code, requestId);
    }
    if (data === null) throw new Error("Gateway returned an invalid response.");
    return data;
  }
  const proxy = (token: string, path: string, method = "GET", body?: unknown) => {
    if (!token) throw new Error("Link your MT5 account first.");
    return call("proxy", path, token, method, body);
  };
  return {
    async connect(input: MT5ConnectionInput, identity: MT5AppIdentity) {
      validateConnection(input);
      const login = Number(input.accountNumber);
      if (!Number.isSafeInteger(login) || login <= 0) throw new Error("Enter a valid MT5 account number.");
      const data = await call("link", undefined, undefined, "POST", { login, password: input.password, server: input.server.trim(), email: identity.email, adminId: identity.admin_id });
      if (typeof data.token !== "string" || !data.token || typeof data.account_id !== "string" || data.account?.connected !== true || data.account.login !== login) throw new Error("Gateway did not confirm this MT5 account connection.");
      return data as { account_id: string; token: string; account: MT5Account };
    },
    async reconnect(token: string, password: string) {
      if (!token) throw new Error("Your saved MT5 session is missing. No replacement account was created; restore the original saved session or contact support.");
      if (!password || password.length > 256) throw new Error("Enter your MT5 trading password.");
      return call("reconnect", undefined, token, "POST", { password });
    },
    async account(token: string): Promise<MT5Account> {
      const data = await proxy(token, "account");
      if (typeof data.login !== "number" || typeof data.balance !== "number" || typeof data.server !== "string") throw new Error("Gateway returned incomplete account details.");
      if (data.connected === false) throw new Error("MT5 account is disconnected. Use Reconnect with its trading password.");
      return data;
    },
    positions: (token: string) => proxy(token, "positions"),
    history: (token: string) => proxy(token, "history"),
    quote: (token: string, symbol: string) => proxy(token, `quote/${symbol}`),
    async trade(token: string, order: { symbol: string; side: "buy" | "sell"; volume: number; sl: number | null; tp: number | null; comment: string }) {
      preserveOrderStops({ stopLoss: order.sl ?? undefined, takeProfit: order.tp ?? undefined });
      const quote = await proxy(token, `quote/${order.symbol}`);
      if (quote.symbol !== order.symbol) throw new Error(`Symbol "${order.symbol}" does not exist exactly on the connected broker.`);
      return proxy(token, "order", "POST", { ...order, deviation: 20 });
    },
    modify: (token: string, body: { ticket: number; sl: number | null; tp: number | null }) => proxy(token, "modify", "POST", body),
    close: (token: string, body: { ticket: number; volume?: number }) => proxy(token, "close", "POST", body),
    closeAll: (token: string) => proxy(token, "close_all", "POST"),
    disconnect: (token: string) => proxy(token, "me", "DELETE"),
    health: () => call("health"),
  };
}