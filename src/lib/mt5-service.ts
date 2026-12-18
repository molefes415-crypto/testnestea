import { MT5_API_BASE, makeMT5Handle, parseMT5Handle, preserveOrderStops, validateConnection, type MT5Account, type MT5ConnectionInput } from "./mt5-contract";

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

export type MT5LinkedAccount = { accountId: string; login: number; server: string; label: string | null; connection_status: string };

export function createMT5Service(request: typeof fetch = fetch, options: { retryReadFailures?: boolean } = {}) {
  async function call(endpoint: string, init: { method?: string; session?: string; accountId?: string; body?: unknown; query?: Record<string, string>; secret?: string } = {}) {
    const method = init.method ?? "GET";
    const url = new URL(`${MT5_API_BASE}/${endpoint}`);
    for (const [k, v] of Object.entries(init.query ?? {})) url.searchParams.set(k, v);
    const headers = new Headers({ Accept: "application/json" });
    if (init.body !== undefined) headers.set("Content-Type", "application/json");
    if (init.session) headers.set("Authorization", `Bearer ${init.session}`);
    if (init.accountId) headers.set("X-MT5-Account", init.accountId);
    const slow = endpoint === "connect.php" || endpoint === "reconnect.php";
    let response: Response;
    try {
      const send = () => request(url.toString(), { method, headers, body: init.body === undefined ? undefined : JSON.stringify(init.body), signal: AbortSignal.timeout(slow ? 300000 : 30000), redirect: "error", credentials: "omit" });
      try { response = await send(); }
      catch (error) {
        // Only opted-in read requests can recover; never replay a trading write or login.
        if (!options.retryReadFailures || method !== "GET" || !(error instanceof TypeError)) throw error;
        await new Promise(resolve => setTimeout(resolve, 500));
        response = await send();
      }
    } catch (error) {
      if (typeof window === "undefined") {
        const cause = error instanceof Error ? error.cause : undefined;
        const code = cause && typeof cause === "object" && "code" in cause ? String(cause.code).replace(/[^A-Z0-9_]/g, "").slice(0, 64) : "unknown";
        // Never log URLs, headers, tokens, bodies or an upstream error's free-form message.
        console.error("MT5 gateway transport failure", { endpoint, method, kind: error instanceof Error ? error.name : "unknown", code });
      }
      if (error instanceof Error && (error.name === "TimeoutError" || error.name === "AbortError")) {
        if (slow) throw new Error("The broker login did not finish in time. Do not add the account again; open Accounts and refresh to see whether it was saved.");
        throw new Error("MT5 gateway connection timed out. Try again and check the trading server.");
      }
      // A dropped connect/reconnect may still finish on the server, so never invite a second attempt.
      if (slow) throw new Error("The connection dropped before the broker login finished. Do not try again yet; open Accounts and refresh in a minute to see whether it was saved.");
      if (typeof window === "undefined") throw new Error("The robot server could not reach the MT5 gateway. Your app connection may still work; server trading was not confirmed. Try again shortly.");
      throw new Error("Cannot reach the MT5 gateway. Check your internet connection and try again.");
    }
    const raw = await response.text().catch(() => "");
    let data: any = null;
    try { data = raw ? JSON.parse(raw) : null; } catch { /* Error pages are not exposed as account data. */ }
    if (!response.ok) {
      const inner = data?.data && typeof data.data === "object" ? data.data : data;
      const reason = inner?.detail;
      let detail = typeof data?.message === "string" ? data.message : `Gateway request failed (${response.status}).`;
      if (typeof reason === "string") detail = reason;
      else if (typeof reason?.comment === "string") detail = reason.comment;
      else if (typeof reason?.message === "string") {
        detail = reason.message;
        const terminal = reason?.mt5_error?.message;
        if (typeof terminal === "string" && terminal && terminal !== "Success" && !detail.includes(terminal)) detail += ` (${terminal})`;
      }
      const secrets = [init.session, init.secret].filter((v): v is string => Boolean(v));
      const safe = secrets.reduce((text, secret) => text.split(secret).join("[redacted]"), detail);
      const code = typeof data?.code === "string" && /^[A-Z0-9_]{1,64}$/.test(data.code) ? data.code : null;
      throw new MT5GatewayError(response.status, `MT5 gateway (${response.status})${code ? ` ${code}` : ""}: ${safe}`, code, null);
    }
    if (data === null || typeof data !== "object") throw new Error("Gateway returned an invalid response.");
    return data;
  }
  const scoped = (handle: string) => {
    const parsed = parseMT5Handle(handle);
    if (!parsed) throw new MT5GatewayError(401, "MT5 gateway (401): This saved account is from the old system. Add it again.", "LEGACY_TOKEN");
    return parsed;
  };
  const read = async (handle: string, endpoint: string, query?: Record<string, string>) => {
    const { session, accountId } = scoped(handle);
    const data = await call(endpoint, { session, accountId, query });
    return data.data;
  };
  const trade = async (handle: string, action: string, body?: Record<string, unknown>) => {
    const { session, accountId } = scoped(handle);
    return (await call("trade.php", { method: "POST", session, accountId, body: { ...(body ?? {}), action } })).data;
  };
  return {
    /** Silent MT5 session for a verified licence; 409 EMAIL_VERIFICATION_REQUIRED until the email is confirmed once. */
    async session(licenceKey: string, deviceId?: string) {
      const data = await call("identity.php", { method: "POST", body: { action: "session", licenceKey, deviceId } });
      if (typeof data.session?.token !== "string" || !/^[a-f0-9]{64}$/.test(data.session.token)) throw new Error("MT5 session was not created.");
      return data.session.token as string;
    },
    requestCode: (licenceKey: string, email: string) => call("identity.php", { method: "POST", body: { action: "request_code", licenceKey, email } }),
    async verifyCode(licenceKey: string, email: string, code: string, deviceId?: string) {
      const data = await call("identity.php", { method: "POST", body: { action: "verify_code", licenceKey, email, code, deviceId } });
      if (typeof data.session?.token !== "string" || !/^[a-f0-9]{64}$/.test(data.session.token)) throw new Error("MT5 session was not created.");
      return data.session.token as string;
    },
    async accounts(session: string): Promise<MT5LinkedAccount[]> {
      const data = await call("accounts.php", { session });
      if (!Array.isArray(data.data)) throw new Error("Gateway returned an invalid account list.");
      return data.data.filter((a: any) => a && typeof a.accountId === "string" && Number.isSafeInteger(a.login) && typeof a.server === "string");
    },
    async connect(input: MT5ConnectionInput, session: string) {
      validateConnection(input);
      const login = Number(input.accountNumber);
      if (!Number.isSafeInteger(login) || login <= 0) throw new Error("Enter a valid MT5 account number.");
      const data = await call("connect.php", { method: "POST", session, secret: input.password, body: { login, password: input.password, server: input.server.trim() } });
      const a = data.account;
      if (typeof a?.accountId !== "string" || a.login !== login) throw new Error("Gateway did not confirm this MT5 account connection.");
      return { token: makeMT5Handle(session, a.accountId), status: String(a.connection_status ?? "") };
    },
    async reconnect(handle: string, password: string) {
      const { session, accountId } = scoped(handle);
      if (!password || password.length > 256) throw new Error("Enter your MT5 trading password.");
      return call("reconnect.php", { method: "POST", session, secret: password, body: { accountId, password } });
    },
    async account(handle: string): Promise<MT5Account> {
      const data = await read(handle, "account.php");
      if (typeof data?.login !== "number" || typeof data.balance !== "number" || typeof data.server !== "string") throw new Error("Gateway returned incomplete account details.");
      if (data.connected === false) throw new Error("MT5 account is disconnected. Use Reconnect with its trading password.");
      return data;
    },
    positions: (handle: string) => read(handle, "positions.php"),
    history: (handle: string) => read(handle, "history.php"),
    quote: (handle: string, symbol: string) => read(handle, "quote.php", { symbol }),
    async trade(handle: string, order: { symbol: string; side: "buy" | "sell"; volume: number; sl: number | null; tp: number | null; comment: string }) {
      preserveOrderStops({ stopLoss: order.sl ?? undefined, takeProfit: order.tp ?? undefined });
      const quote = await read(handle, "quote.php", { symbol: order.symbol });
      if (quote?.symbol !== order.symbol) throw new Error(`Symbol "${order.symbol}" does not exist exactly on the connected broker.`);
      return trade(handle, "order", { ...order, deviation: 20 });
    },
    modify: (handle: string, body: { ticket: number; sl: number | null; tp: number | null }) => trade(handle, "modify", body),
    close: (handle: string, body: { ticket: number; volume?: number }) => trade(handle, "close", body),
    closeAll: (handle: string) => trade(handle, "close_all"),
    async disconnect(handle: string) {
      const { session, accountId } = scoped(handle);
      return call("disconnect.php", { method: "POST", session, body: { accountId } });
    },
    health: () => call("health.php"),
  };
}
