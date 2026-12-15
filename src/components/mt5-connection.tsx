import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { ArrowLeft, ChevronDown, Eye, EyeOff, LockKeyhole, Plus, RefreshCw, ShieldCheck, Unlink, Wifi, WifiOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useWalletMotion } from "@/hooks/use-wallet-motion";
import { createMT5Service, findSavedMT5Account, isMT5Disconnected, isMT5SessionExpired, matchesMT5Identity, MT5GatewayError } from "@/lib/mt5-service";
import { type MT5Account, parseMT5Handle } from "@/lib/mt5-contract";
import { readLicenceKeys, resolveMT5Session, savedFromLinked } from "@/lib/mt5-session";
import { ACTIVE_KEY, SAVED_KEY, parseSaved, removeSaved, upsertSaved, firstFourLoginDigits, type SavedMT5Account } from "@/lib/mt5-saved-accounts";
import mt5LogoUrl from "@/assets/mt5-transparent.png";
import justMarketsLogo from "@/assets/brokers/justmarkets-transparent.png";
import exnessLogo from "@/assets/brokers/exness.svg.asset.json";
import icMarketsLogo from "@/assets/brokers/ic-markets.png.asset.json";
import pepperstoneLogo from "@/assets/brokers/pepperstone.svg.asset.json";
import razorMarketsLogo from "@/assets/brokers/razor-markets.png.asset.json";
import accuMarketsLogo from "@/assets/brokers/accumarkets.png.asset.json";
import { BROKER_SERVERS } from "@/lib/mt5-broker-servers";
import derivLogo from "@/assets/brokers/deriv.png.asset.json";
import { MT5OpenTrades } from "@/components/mt5-open-trades";

const mt5Logo = { url: mt5LogoUrl };

const brokers = [
  { pattern: /justmarkets/i, name: "JustMarkets", logo: justMarketsLogo },
  { pattern: /exness|exnes/i, name: "Exness", logo: exnessLogo.url },
  { pattern: /razor[\s_-]*markets/i, name: "Razor Markets", logo: razorMarketsLogo.url },
  { pattern: /accu[\s_-]*markets/i, name: "AccuMarkets", logo: accuMarketsLogo.url },
  { pattern: /xmglobal|^xm/i, name: "XM", logo: mt5Logo.url },
  { pattern: /deriv/i, name: "Deriv", logo: derivLogo.url },
  { pattern: /icmarkets|ic markets/i, name: "IC Markets", logo: icMarketsLogo.url },
  { pattern: /pepperstone/i, name: "Pepperstone", logo: pepperstoneLogo.url },
  { pattern: /metaquotes/i, name: "MetaQuotes Software Corp.", logo: mt5Logo.url },
];
function brokerName(server: string) { return brokers.find(b => b.pattern.test(server))?.name ?? server; }
function BrokerLogo({ server, large = false }: { server: string; large?: boolean }) {
  const broker = brokers.find(b => b.pattern.test(server));
  return <img src={broker?.logo ?? mt5Logo.url} alt={broker ? `${broker.name} logo` : "MetaTrader 5"} className={large ? "mx-auto h-16 w-24 object-contain" : "mt-1 h-11 w-12 object-contain"} />;
}

type Status = "checking" | "verified" | "expired" | "unavailable" | "disconnected" | "diagnostic";

export function AccountCardFace({ login, server, info, status }: { login: number; server: string; info?: MT5Account; status: Status }) {
  const connected = status === "verified" && info?.connected !== false;
  const connectionLabel = status === "checking" ? "Checking connection" : status === "diagnostic" ? "Gateway error · check reference" : connected ? "Connected" : "Disconnected";
  const demo = /demo/i.test(server);
  const money = (value?: number) => value === undefined || status !== "verified" ? "—" : new Intl.NumberFormat("en", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(value);
  return <span className="mt5-debit-face">
    <span className="mt5-debit-header"><span className="min-w-0"><span className="mt5-debit-login" aria-label="Account login first four digits">{firstFourLoginDigits(login)}</span><span className="mt5-debit-broker">{brokerName(server)}</span></span><BrokerLogo server={server} /></span>
    <span className={`mt5-debit-connection ${status === "checking" ? "" : connected ? "mt5-connected-check" : "mt5-disconnected-check"}`} title={connectionLabel} aria-label={connectionLabel}>{connected ? <Wifi /> : status === "checking" ? <RefreshCw className="animate-spin" /> : <WifiOff />}</span>
    <span className="mt5-debit-metrics">{([ ["Balance", info?.balance], ["Equity", info?.equity], ["Margin", info?.margin] ] as const).map(([label, value]) => <span key={label}><span className="mt5-debit-label">{label}</span><span className="mt5-debit-value">{money(value)}</span><span className="mt5-debit-currency">{status === "verified" ? info?.currency : ""}</span></span>)}</span>
    <span className="mt5-debit-footer"><span className="min-w-0"><span className="mt5-debit-holder">{info?.name || "—"}</span></span><span className={`mt5-debit-type${demo ? " mt5-debit-type-demo" : ""}`}>{demo ? "Demo" : "Live"}</span></span>
  </span>;
}

export function MT5Background() {
  const ref = useRef<HTMLDivElement>(null);
  const [video, setVideo] = useState<string | null>(null);
  useEffect(() => {
    const apply = (data: { accent?: unknown; image?: unknown; video?: unknown }) => {
      if (typeof data.accent === "string" && CSS.supports("color", data.accent)) document.documentElement.style.setProperty("--mt5-theme-accent", data.accent);
      const media = (value: unknown) => typeof value === "string" && /^(https?:\/\/|\/|data:image\/|data:video\/|blob:)/.test(value) ? value : null;
      const image = media(data.image);
      if (ref.current) ref.current.style.backgroundImage = image ? `url(${JSON.stringify(image)})` : "none";
      setVideo(media(data.video));
    };
    try { apply(JSON.parse(localStorage.getItem("appThemeColor") || "{}")); } catch { /* Use default theme. */ }
    const receive = (event: MessageEvent) => {
      if (event.origin !== window.location.origin || event.source !== window.parent || event.data?.type !== "tn-mt5-appearance") return;
      apply(event.data);
    };
    window.addEventListener("message", receive);
    if (window.parent !== window) window.parent.postMessage({ type: "tn-mt5-ready" }, window.location.origin);
    return () => window.removeEventListener("message", receive);
  }, []);
  return <div ref={ref} className="mt5-background" aria-hidden="true">{video && <video src={video} autoPlay loop muted playsInline />}</div>;
}

export function MT5Connection({ android = false }: { android?: boolean }) {
  const service = useMemo(() => createMT5Service(), []);
  const [account, setAccount] = useState<MT5Account | null>(null);
  const [token, setToken] = useState("");
  const [saved, setSaved] = useState<SavedMT5Account[]>([]);
  const [savedLoaded, setSavedLoaded] = useState(false);
  const [status, setStatus] = useState<Record<string, Status>>({});
  const [server, setServer] = useState("");
  const [pickerOpen, setPickerOpen] = useState(false);
  const [pickerBroker, setPickerBroker] = useState("");
  const [accountNumber, setAccountNumber] = useState("");
  const [reconnectToken, setReconnectToken] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState("");
  const [message, setMessage] = useState("");
  const [notice, setNotice] = useState("");
  const [view, setView] = useState<"accounts" | "login">("accounts");
  const [details, setDetails] = useState<Record<string, MT5Account>>({});
  const [walletExpanded, setWalletExpanded] = useState(false);
  const [session, setSession] = useState("");
  const [needsEmail, setNeedsEmail] = useState(false);
  const [email, setEmail] = useState(() => { try { const p = JSON.parse(localStorage.getItem("userProfile") || "{}"); return typeof p?.email === "string" ? p.email : ""; } catch { return ""; } });
  const [code, setCode] = useState("");
  const [codeSent, setCodeSent] = useState(false);
  const licences = () => readLicenceKeys(localStorage.getItem("savedEAs"), localStorage.getItem("mobi_license_key"));
  const deviceId = () => localStorage.getItem("tn_device_id") || undefined;
  const wallet = useWalletMotion(token, view === "accounts" && walletExpanded);

  function persist(list: SavedMT5Account[]) {
    setSaved(list);
    localStorage.setItem(SAVED_KEY, JSON.stringify(list));
  }
  function activate(t: string, info: MT5Account) {
    wallet.capture();
    setToken(t);
    setAccount(info);
    setDetails(d => ({ ...d, [t]: info }));
    localStorage.setItem(ACTIVE_KEY, t);
    localStorage.setItem("mt_connected_mt5", "true");
  }
  function clearActive() {
    setToken("");
    setAccount(null);
    localStorage.removeItem(ACTIVE_KEY);
    localStorage.removeItem("mt_connected_mt5");
  }
  function connectionFailed(t: string, error: unknown) {
    const expired = isMT5SessionExpired(error);
    const disconnected = !expired && isMT5Disconnected(error);
    const diagnostic = error instanceof MT5GatewayError && error.status === 505;
    setStatus(s => ({ ...s, [t]: expired ? "expired" : disconnected ? "disconnected" : diagnostic ? "diagnostic" : "unavailable" }));
    if (localStorage.getItem(ACTIVE_KEY) === t) {
      if (expired) clearActive();
      else { setToken(t); localStorage.removeItem("mt_connected_mt5"); }
    }
    setMessage(error instanceof Error ? error.message : "Connection could not be verified.");
  }

  function beginReconnect(a: SavedMT5Account) {
    setReconnectToken(a.token);
    setServer(a.server);
    setAccountNumber(String(a.login));
    setPassword("");
    setMessage("");
    setNotice(`Reconnecting keeps ${a.login} and its existing saved session.`);
    setView("login");
  }

  useEffect(() => {
    if (!token || status[token] !== "unavailable") return;
    let cancelled = false;
    let checking = false;
    const retry = async () => {
      if (checking || document.hidden || localStorage.getItem(ACTIVE_KEY) !== token) return;
      checking = true;
      try {
        const info = await service.account(token);
        const entry = saved.find(a => a.token === token);
        if (entry && !matchesMT5Identity(info, entry.login, entry.server)) throw new Error("Gateway returned a different login or broker server. The saved account was not changed.");
        if (!cancelled && localStorage.getItem(ACTIVE_KEY) === token) {
          activate(token, info);
          setStatus(s => ({ ...s, [token]: "verified" }));
          setMessage("");
        }
      } catch (error) { if (!cancelled) connectionFailed(token, error); }
      finally { checking = false; }
    };
    const timer = window.setInterval(retry, 15000);
    window.addEventListener("online", retry);
    window.addEventListener("focus", retry);
    document.addEventListener("visibilitychange", retry);
    return () => { cancelled = true; window.clearInterval(timer); window.removeEventListener("online", retry); window.removeEventListener("focus", retry); document.removeEventListener("visibilitychange", retry); };
  }, [token, status[token], service, saved]);

  function verifyAll(list: SavedMT5Account[], active: string | null) {
    setStatus(Object.fromEntries(list.map(a => [a.token, "checking" as Status])));
    list.forEach(a => {
      service.account(a.token)
        .then(info => {
          if (!matchesMT5Identity(info, a.login, a.server)) throw new Error("Gateway returned a different login or broker server. The saved account was not changed.");
          setStatus(s => ({ ...s, [a.token]: "verified" }));
          setDetails(d => ({ ...d, [a.token]: info }));
          if (a.token === active) activate(a.token, info);
        })
        .catch(error => connectionFailed(a.token, error));
    });
  }

  // Load this customer's linked accounts from the server, so every device shows the same list.
  async function loadLinked(nextSession: string, previous: SavedMT5Account[]) {
    const linked = await service.accounts(nextSession);
    const list = savedFromLinked(nextSession, linked, previous);
    const previousActive = parseMT5Handle(localStorage.getItem(ACTIVE_KEY) || "")?.accountId;
    const active = list.find(a => parseMT5Handle(a.token)?.accountId === previousActive)?.token ?? null;
    persist(list);
    if (active) localStorage.setItem(ACTIVE_KEY, active); else clearActive();
    setSession(nextSession);
    setNeedsEmail(false);
    verifyAll(list, active);
    return list;
  }

  // On open: start the MT5 session silently from the existing licence login. Old-system tokens are not used.
  useEffect(() => {
    const previous = parseSaved(localStorage.getItem(SAVED_KEY)).filter(a => parseMT5Handle(a.token));
    if (!parseMT5Handle(localStorage.getItem(ACTIVE_KEY) || "")) clearActive();
    setSaved(previous);
    (async () => {
      const result = await resolveMT5Session(service, previous, licences(), deviceId());
      if (result.session) await loadLinked(result.session, previous);
      else { persist(previous); setNeedsEmail(result.needsEmail); if (result.error) setMessage(result.error); }
    })().catch(error => setMessage(error instanceof Error ? error.message : "MT5 accounts could not be loaded."))
      .finally(() => setSavedLoaded(true));
  }, [service]);

  async function sendCode() {
    if (loading) return;
    setLoading(true); setMessage(""); setNotice("");
    try {
      const key = licences()[0];
      if (!key) throw new Error("Activate your EA licence first.");
      await service.requestCode(key, email.trim());
      setCodeSent(true);
      setNotice(`A 6-digit code was sent to ${email.trim()}.`);
    } catch (error) { setMessage(error instanceof Error ? error.message : "Code could not be sent."); }
    finally { setLoading(false); }
  }

  async function confirmCode(event: FormEvent) {
    event.preventDefault();
    if (loading) return;
    setLoading(true); setMessage(""); setNotice("");
    try {
      const key = licences()[0];
      if (!key) throw new Error("Activate your EA licence first.");
      const next = await service.verifyCode(key, email.trim(), code.trim(), deviceId());
      setCode(""); setCodeSent(false);
      const list = await loadLinked(next, saved);
      setNotice("Email confirmed.");
      if (list.length) setView("accounts");
    } catch (error) { setMessage(error instanceof Error ? error.message : "Code could not be confirmed."); }
    finally { setLoading(false); }
  }

  async function connect(event: FormEvent) {
    event.preventDefault();
    if (loading) return;
    if (!savedLoaded) { setMessage("Checking saved accounts. Try again in a moment."); return; }
    if (!server) { setMessage("Choose your broker server first."); return; }
    setLoading(true);
    setMessage("");
    setNotice("");
    const existingToken = reconnectToken;
    try {
      const login = Number(accountNumber);
      const savedMatch = existingToken
        ? saved.find(a => a.token === existingToken && matchesMT5Identity(a, login, server))
        : findSavedMT5Account(saved, login, server);
      if (existingToken && !savedMatch) {
        throw new Error("The saved recovery session does not match this login and broker server. No account was linked or changed.");
      }

      let sessionToken = existingToken || savedMatch?.token || "";
      let usedReconnect = false;
      if (existingToken) {
        // Reconnect only the existing token's terminal. Never link, delete or replace the account.
        await service.reconnect(existingToken, password);
        usedReconnect = true;
      } else if (savedMatch) {
        // An exact login + server match is an existing account, not a new registration.
        setReconnectToken(savedMatch.token);
        try {
          await service.account(savedMatch.token);
        } catch (error) {
          if (!isMT5Disconnected(error)) throw error;
          await service.reconnect(savedMatch.token, password);
          usedReconnect = true;
        }
      } else {
        if (!session) { setNeedsEmail(true); throw new Error("Confirm your email once before adding an MT5 account."); }
        // Linking is reserved for an intentional new-account login.
        const result = await service.connect({ server, accountNumber, password }, session);
        sessionToken = result.token;
      }
      const info = await service.account(sessionToken);
      if (!matchesMT5Identity(info, login, server)) throw new Error("Gateway returned a different login or broker server. Connection not confirmed; no saved account was changed.");
      persist(upsertSaved(saved, { token: sessionToken, login: info.login, server: info.server, currency: info.currency }));
      setStatus(s => ({ ...s, [sessionToken]: "verified" as Status }));
      activate(sessionToken, info);
      setNotice(`${usedReconnect ? "Reconnected" : savedMatch ? "Saved account restored" : "Login verified"} · ${info.server} · ${info.login}`);
      setReconnectToken("");
      setServer("");
      setAccountNumber("");
      setView("accounts");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Connection could not be verified.");
    } finally {
      setPassword("");
      setLoading(false);
    }
  }

  async function switchTo(a: SavedMT5Account) {
    setBusy(a.token);
    setMessage("");
    setNotice("");
    try {
      const info = await service.account(a.token);
      if (!matchesMT5Identity(info, a.login, a.server)) throw new Error("Gateway returned a different login or broker server. The saved account was not changed.");
      setStatus(s => ({ ...s, [a.token]: "verified" }));
      activate(a.token, info);
      setWalletExpanded(false);
      setNotice(`Switched to ${info.server} · ${info.login}`);
    } catch (error) {
      connectionFailed(a.token, error);
      if (isMT5Disconnected(error) || isMT5SessionExpired(error)) {
        beginReconnect(a);
        setMessage(error instanceof Error ? error.message : "The saved account needs reconnection.");
        return;
      }
      return;
    } finally {
      setBusy("");
    }
  }

  async function unlink(a: SavedMT5Account) {
    setBusy(a.token);
    setMessage("");
    setNotice("");
    try {
      if (status[a.token] !== "expired") await service.disconnect(a.token);
    } catch (error) {
      // If the session is already gone at the gateway, still remove it locally.
      if (!(error instanceof Error && /\((401|403|404)\)/.test(error.message))) {
        setMessage(error instanceof Error ? error.message : "Unlink failed.");
        setBusy("");
        return;
      }
    }
    persist(removeSaved(saved, a.token));
    if (a.token === token) clearActive();
    setNotice(`Unlinked ${a.login}. You can link it again any time.`);
    setBusy("");
  }

  const otherAccounts = saved.filter(a => !account || a.token !== token);
  const accountAlerts = <>{message && <div role="alert" className="mb-4 rounded-md border border-destructive/40 bg-destructive/10 p-4 text-sm">{message}</div>}{notice && <div role="status" className="mb-4 text-sm text-primary">{notice}</div>}</>;

  if (view === "accounts") return (
    <main className="mt5-workspace mt5-accounts min-h-screen bg-background text-foreground">
      <MT5Background />
      <div ref={wallet.root} className="mx-auto max-w-lg px-3 pb-8">
        <header className="flex h-18 items-center gap-3 px-2">
          <h1 className="flex-1 text-xl font-semibold">Accounts</h1>
          <ShieldCheck className="size-6 text-muted-foreground" aria-label="Personal account access" />
          <Button variant="ghost" size="icon" aria-label="Refresh accounts" title="Refresh accounts" disabled={Boolean(busy) || saved.length === 0} onClick={async () => {
            setBusy("refresh");
            setMessage("");
            await Promise.all(saved.map(async a => {
              try {
                const info = await service.account(a.token);
                if (!matchesMT5Identity(info, a.login, a.server)) throw new Error("Account login or broker server mismatch");
                setDetails(d => ({ ...d, [a.token]: info }));
                setStatus(s => ({ ...s, [a.token]: "verified" }));
                if (a.token === token) activate(a.token, info);
              } catch (error) {
                connectionFailed(a.token, error);
              }
            }));
            setBusy("");
          }}><RefreshCw className={busy === "refresh" ? "animate-spin" : ""} /></Button>
          <Button variant="ghost" size="icon" aria-label="Add MT5 account" title="Add MT5 account" disabled={!savedLoaded} onClick={() => { setReconnectToken(""); setMessage(""); setNotice(""); setView("login"); }}><Plus className="size-7" /></Button>
        </header>
        {accountAlerts}
        {account && <section key={`${account.server}:${account.login}`} data-wallet-id={`${account.server}:${account.login}`} className="mt5-account-block mt5-bank-card mt5-wallet-card mt5-wallet-card-active" aria-label="Active account">
          <AccountCardFace login={account.login} server={account.server} info={account} status={status[token] ?? "checking"} />
          <div className="mt-2 flex items-center justify-between gap-2"><span className="text-xs text-primary">Main account</span><span className="flex items-center gap-1">{(status[token] === "disconnected" || status[token] === "expired") && <Button variant="ghost" size="sm" disabled={Boolean(busy)} aria-label={`Reconnect ${account.login}`} onClick={() => { const entry = saved.find(a => a.token === token); if (entry) beginReconnect(entry); }}><RefreshCw className="size-4" />Reconnect</Button>}{status[token] === "unavailable" && <Button variant="ghost" size="sm" disabled={Boolean(busy)} aria-label={`Retry ${account.login}`} onClick={() => { const entry = saved.find(a => a.token === token); if (entry) void switchTo(entry); }}><RefreshCw className="size-4" />Retry</Button>}<Button variant="ghost" size="sm" disabled={Boolean(busy)} aria-label={`Unlink ${account.login}`} onClick={() => { const entry = saved.find(a => a.token === token); if (entry) void unlink(entry); }}><Unlink className="size-4" />Unlink</Button></span></div>
        </section>}
        <section className="mt5-wallet-chooser" aria-label="Saved accounts">
          <div className="mt5-wallet-heading"><h2>Other accounts</h2>{otherAccounts.length > 0 && <Button variant="ghost" size="sm" aria-expanded={walletExpanded} aria-controls="mt5-saved-wallet" onClick={() => setWalletExpanded(v => !v)}>{walletExpanded ? "Stack cards" : "View cards"}<ChevronDown className={walletExpanded ? "rotate-180" : ""}/></Button>}</div>
          <div className="mt5-wallet-scroll" role="region" aria-label="Choose saved account" tabIndex={0}>
          <ul id="mt5-saved-wallet" className={`mt5-wallet-stack ${walletExpanded ? "mt5-wallet-expanded" : "mt5-wallet-folded"}`}>{otherAccounts.map(a => {
            const info = details[a.token];
            const s = status[a.token] ?? "checking";
            return <li key={a.token} data-wallet-id={`${a.server}:${a.login}`} className="mt5-account-block mt5-saved-bank-card mt5-wallet-card">
              <Button variant="ghost" className="mt5-account-select" disabled={Boolean(busy) || s === "checking" || s === "diagnostic"} onClick={() => void switchTo(a)} aria-label={`Switch to ${a.login}`}>
                <AccountCardFace login={a.login} server={a.server} info={info} status={s} />
              </Button>
              <div className="mt5-wallet-card-actions flex items-center justify-between gap-2 px-4 pb-2"><span className="text-xs text-muted-foreground">{s === "verified" ? "Verified" : s === "expired" ? "Saved token rejected" : s === "disconnected" ? "Reconnect required" : s === "unavailable" ? "Connection unavailable" : s === "diagnostic" ? "Gateway error · check reference" : "Verifying session"}</span><span className="flex items-center gap-1">{(s === "disconnected" || s === "expired") && <Button type="button" variant="ghost" size="sm" disabled={Boolean(busy)} onClick={() => beginReconnect(a)} aria-label={`Reconnect ${a.login}`}><RefreshCw className="size-4" />Reconnect</Button>}{s === "unavailable" && <Button type="button" variant="ghost" size="sm" disabled={Boolean(busy)} onClick={() => void switchTo(a)} aria-label={`Retry ${a.login}`}><RefreshCw className="size-4" />Retry</Button>}<Button type="button" variant="ghost" size="sm" disabled={Boolean(busy)} onClick={() => void unlink(a)} title={`Unlink ${a.login}`} aria-label={`Unlink ${a.login}`}><Unlink className="size-4" />Unlink</Button></span></div>
            </li>;
          })}
          </ul>
          {account && otherAccounts.length === 0 && <p className="px-2 text-sm text-muted-foreground">No other saved accounts</p>}
          </div>
          {!account && saved.length === 0 && <section className="mt5-account-block py-6 text-center" aria-label="Connection status"><img src={mt5Logo.url} alt="MetaTrader 5" className="mx-auto size-12 object-contain" /><h2 className="mt-3 text-lg font-semibold">MT5 Disconnected</h2><p className="mt-2 text-sm text-muted-foreground">No saved accounts</p></section>}
        </section>
        {android && account && token && status[token] === "verified" && <MT5OpenTrades key={token} token={token} currency={account.currency} />}
      </div>
    </main>
  );

  return (
    <main className="mt5-workspace min-h-screen bg-background px-5 py-8 text-foreground">
      <MT5Background />
      <div className="mx-auto max-w-lg">
        <div className="mb-4 flex items-center gap-3"><Button type="button" variant="ghost" size="icon" aria-label="Back to accounts" disabled={loading} onClick={() => { setReconnectToken(""); setPickerOpen(false); setView("accounts"); }}><ArrowLeft /></Button><h1 className="text-base font-semibold">{reconnectToken ? "Reconnect account" : "Add account"}</h1></div>
        <div className="mt5-neon-header py-5 text-center font-bold text-primary">MT5 ACCOUNT</div>
        <div className="py-6 text-center">
          <div role="status" className="mb-6 flex items-center justify-center gap-2 text-xs font-semibold uppercase text-muted-foreground"><span className="size-2 rounded-full bg-primary" />{loading ? reconnectToken ? "Reconnecting…" : "Verifying login…" : account ? `MT5 Connected · ${account.login}` : "MT5 Disconnected"}</div>
          <img src={mt5Logo.url} alt="MT5" className="mx-auto mb-5 size-22 rounded-lg object-contain" />
          <h2 className="mt5-neon-title text-base font-black uppercase">{reconnectToken ? "Reconnect MT5 Account" : "MT5 Login Details"}</h2>
        </div>
        {!session && needsEmail ? <form onSubmit={confirmCode} className="space-y-4" aria-label="Confirm your email">
          <p className="text-sm text-muted-foreground">Confirm your email once. Your MT5 accounts stay linked to you across all your EA licences.</p>
          <div className="space-y-2"><label htmlFor="mt5-email" className="text-sm font-medium">Email</label><Input id="mt5-email" type="email" value={email} onChange={e => setEmail(e.target.value)} required maxLength={254} autoComplete="email" className="mt5-neon-field h-14 bg-card" /></div>
          <Button type="button" size="lg" variant="ghost" className="mt5-neon-field h-12 w-full bg-card uppercase text-foreground" disabled={loading || !email.trim()} onClick={() => void sendCode()}>{codeSent ? "Send new code" : "Send code"}</Button>
          {codeSent && <div className="space-y-2"><label htmlFor="mt5-code" className="text-sm font-medium">6-digit code</label><Input id="mt5-code" value={code} onChange={e => setCode(e.target.value.replace(/\D/g, ""))} required inputMode="numeric" pattern="[0-9]{6}" maxLength={6} autoComplete="one-time-code" className="mt5-neon-field h-14 bg-card" /></div>}
          {message && <div role="alert" className="rounded-md border border-destructive/40 bg-destructive/10 p-4 text-sm leading-relaxed text-foreground">{message}</div>}
          {notice && <div role="status" className="rounded-md border border-primary/40 bg-primary/10 p-4 text-sm text-foreground">{notice}</div>}
          {codeSent && <Button type="submit" size="lg" className="mt5-neon-field h-14 w-full bg-card uppercase text-foreground" disabled={loading || code.length !== 6}><ShieldCheck />{loading ? "Confirming…" : "Confirm email"}</Button>}
        </form> :         <form onSubmit={connect} className="space-y-4">
          <div className="space-y-2"><label htmlFor="mt5-server" className="text-sm font-medium">Broker server</label>
            <div className="relative">
              <Input id="mt5-server" readOnly value={server} placeholder="Choose your server" onClick={() => { if (!reconnectToken) { setPickerOpen(o => !o); setPickerBroker(""); } }} className={`mt5-neon-field h-14 bg-card caret-transparent ${reconnectToken ? "" : "cursor-pointer"}`} />
              {!reconnectToken && pickerOpen && <div className="absolute z-20 mt-1 max-h-72 w-full overflow-y-auto mt5-neon-field rounded-md bg-card p-1 text-foreground shadow-lg backdrop-blur-md">
                {!pickerBroker ? BROKER_SERVERS.map(b => <button key={b.broker} type="button" onClick={() => setPickerBroker(b.broker)} className="flex w-full items-center justify-between rounded px-3 py-3 text-left text-sm font-semibold hover:bg-muted"><span>{b.broker}</span><span className="text-xs text-muted-foreground">›</span></button>)
                : <>
                  <button type="button" onClick={() => setPickerBroker("")} className="w-full rounded px-3 py-2 text-left text-xs text-muted-foreground hover:bg-muted">‹ {pickerBroker}</button>
                  {BROKER_SERVERS.find(b => b.broker === pickerBroker)?.servers.map(sv => <button key={sv} type="button" onClick={() => { setServer(sv); setPickerOpen(false); setPickerBroker(""); }} className={`w-full rounded px-3 py-2.5 text-left text-sm ${server === sv ? "bg-primary/20 text-primary" : "hover:bg-muted"}`}>{sv}</button>)}
                </>}
              </div>}
            </div>
          </div>
          <div className="space-y-2"><label htmlFor="mt5-account" className="text-sm font-medium">MT5 account number</label><Input id="mt5-account" value={accountNumber} readOnly={Boolean(reconnectToken)} onChange={e => setAccountNumber(e.target.value)} required inputMode="numeric" pattern="[0-9]{1,20}" maxLength={20} autoComplete="off" className="mt5-neon-field h-14 bg-card" placeholder="Login" /></div>
          <div className="space-y-2"><label htmlFor="mt5-password" className="text-sm font-medium">MT5 trading password</label><div className="relative"><Input id="mt5-password" value={password} onChange={e => setPassword(e.target.value)} type={showPassword ? "text" : "password"} required maxLength={256} autoComplete="off" className="mt5-neon-field h-14 bg-card pr-12" /><Button type="button" variant="ghost" size="icon" title={showPassword ? "Hide password" : "Show password"} aria-label={showPassword ? "Hide password" : "Show password"} onClick={() => setShowPassword(!showPassword)} className="absolute right-1 top-1.5">{showPassword ? <EyeOff /> : <Eye />}</Button></div></div>
          {message && <div role="alert" className="rounded-md border border-destructive/40 bg-destructive/10 p-4 text-sm leading-relaxed text-foreground">{message}</div>}
          {notice && <div role="status" className="rounded-md border border-primary/40 bg-primary/10 p-4 text-sm text-foreground">{notice}</div>}
          <Button type="submit" size="lg" className="mt5-neon-field h-14 w-full bg-card uppercase text-foreground" disabled={loading}>{reconnectToken ? <RefreshCw /> : <LockKeyhole />}{loading ? reconnectToken ? "Reconnecting…" : "Verifying Login…" : reconnectToken ? "Reconnect Existing Account" : "Link MT5 Account Details"}</Button>
        </form>}

      </div>
    </main>
  );
}
