import { useEffect, useMemo, useState } from "react";
import { History } from "lucide-react";
import { createMT5Service } from "@/lib/mt5-service";
import { ACTIVE_KEY } from "@/lib/mt5-saved-accounts";
import { floatingPerformance, positionSide, readPositions, type Position } from "@/lib/mt5-performance";
import { startPositionStream } from "@/lib/mt5-position-stream";

/** Read-only transaction rows; mounted only for a verified Android wallet selection. */
export function MT5OpenTrades({ token, currency }: { token: string; currency: string }) {
  const service = useMemo(() => createMT5Service(), []);
  const [positions, setPositions] = useState<Position[]>([]);
  const [error, setError] = useState("");
  const [updated, setUpdated] = useState<Date | null>(null);
  useEffect(() => startPositionStream({
    active: () => !document.hidden && localStorage.getItem(ACTIVE_KEY) === token,
    read: () => service.positions(token),
    apply: data => { setPositions(readPositions(data)); setUpdated(new Date()); setError(""); },
    failed: e => setError(e instanceof Error ? e.message : "Open trades unavailable."),
  }), [service, token]);
  const signed = (value: number) => `${value > 0 ? "+" : ""}${new Intl.NumberFormat("en", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(value)}`;
  const tone = (value: number) => value < 0 ? "mt5-trade-loss" : value > 0 ? "mt5-trade-profit" : "";
  return <section className="mt5-open-trades" aria-label="Open trades">
    <div className="mt5-transactions-heading"><h2><History />Open trades</h2><span>{updated ? positions.length : "—"} open</span></div>
    {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
    {updated && <div className="mt5-floating-total"><span>Floating profit / loss · {currency}</span><strong className={tone(floatingPerformance(positions).profit)}>{signed(floatingPerformance(positions).profit)}</strong></div>}
    <div className="mt5-transactions-list">{positions.map(p => <article key={p.ticket} className="mt5-transaction" aria-label={`${p.symbol} open trade ${p.ticket}`}>
      <div className="min-w-0"><h3>{p.symbol} <span className={p.type === 0 ? "mt5-trade-profit" : p.type === 1 ? "mt5-trade-loss" : ""}>{positionSide(p)}</span></h3><p>{p.volume} lots · #{p.ticket}</p>{p.comment && <p>{p.comment}</p>}{p.price_open !== undefined && p.price_current !== undefined && <p>{p.price_open} → {p.price_current}</p>}</div>
      <div className="mt5-transaction-amount"><strong className={tone(p.profit)}>{signed(p.profit)}</strong><span>{currency}</span>{p.swap !== undefined && p.swap !== 0 && <span>Swap {signed(p.swap)}</span>}</div>
    </article>)}</div>
    {!updated && !error && <p role="status" className="mt5-trades-note">Reading broker positions…</p>}
    {updated && !positions.length && <p className="mt5-trades-note">No open trades</p>}
    {updated && <p className="mt5-trades-note">{error ? "Last broker reading" : "Broker reading"} · {updated.toLocaleTimeString()}</p>}
  </section>;
}