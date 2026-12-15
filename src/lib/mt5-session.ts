import { makeMT5Handle, parseMT5Handle } from "./mt5-contract";
import { MT5GatewayError, type createMT5Service } from "./mt5-service";
import type { SavedMT5Account } from "./mt5-saved-accounts";

type Service = ReturnType<typeof createMT5Service>;

/** Licence keys the existing app login saved; each resolves to the same verified customer. */
export function readLicenceKeys(savedEAs: string | null, fallback: string | null): string[] {
  const keys: string[] = [];
  try {
    const list = JSON.parse(savedEAs || "[]");
    if (Array.isArray(list)) for (const ea of list) if (typeof ea?.licenseKey === "string" && ea.licenseKey.trim()) keys.push(ea.licenseKey.trim());
  } catch { /* No saved licences. */ }
  if (fallback?.trim()) keys.push(fallback.trim());
  return [...new Set(keys)];
}

export type SessionResult = { session: string | null; needsEmail: boolean; error: string | null };

/** Reuse a saved MT5 session when it is still accepted, otherwise issue one silently from a licence. */
export async function resolveMT5Session(service: Service, saved: readonly SavedMT5Account[], licences: readonly string[], deviceId?: string): Promise<SessionResult> {
  const known = [...new Set(saved.map(a => parseMT5Handle(a.token)?.session).filter((s): s is string => Boolean(s)))];
  for (const session of known) {
    try { await service.accounts(session); return { session, needsEmail: false, error: null }; }
    catch (error) { if (!(error instanceof MT5GatewayError && error.status === 401)) return { session, needsEmail: false, error: error instanceof Error ? error.message : "MT5 session check failed." }; }
  }
  let needsEmail = false;
  let lastError: string | null = licences.length ? null : "Activate your EA licence first, then open MetaTrader again.";
  for (const key of licences) {
    try { return { session: await service.session(key, deviceId), needsEmail: false, error: null }; }
    catch (error) {
      if (error instanceof MT5GatewayError && error.code === "EMAIL_VERIFICATION_REQUIRED") needsEmail = true;
      else lastError = error instanceof Error ? error.message : "MT5 session could not be started.";
    }
  }
  return { session: null, needsEmail, error: needsEmail ? null : lastError };
}

/** The server's linked accounts become the saved list; handles carry the current session. */
export function savedFromLinked(session: string, linked: readonly { accountId: string; login: number; server: string }[], previous: readonly SavedMT5Account[]): SavedMT5Account[] {
  return linked.map(a => ({
    token: makeMT5Handle(session, a.accountId),
    login: a.login,
    server: a.server,
    currency: previous.find(p => parseMT5Handle(p.token)?.accountId === a.accountId)?.currency,
  }));
}
