# Eaower12 — standalone native Android app

This is a separate Android Studio project, not a TradeNest module or WebView. It uses package `com.eaower12.app`, its own adaptive launcher icon, native Jetpack Compose screens, crimson/gold command-centre styling, optional cyan/emerald palettes, and five sections: Home, Scanner, News, MT5 and Settings.

## Open and run

1. Use a current Android Studio with Android SDK 35 and JDK 17.
2. Open this `eaower12-android` folder itself, not the TradeNest repository root.
3. Let Gradle sync, then run the `app` configuration on an Android 8.0 (API 26) or newer device/emulator.
4. For a release APK use **Build → Generate Signed App Bundle / APK → APK**. Create your own signing key; none is included.

No API key, admin key, PayFast secret, broker password or signing key is embedded. Internet access is HTTPS-only and Android backup is disabled.

## MT5 connection

The app calls `https://tradenestea.com/admin/api/mt5_gateways.php`:

- `POST ?a=link`: numeric login, trading password, exact server, existing app email and mentor ID.
- `GET ?a=proxy&p=account`, `quote/<exact-symbol>`, `ticks/<exact-symbol>&seconds=600`, `positions` with `X-MT5-Token`.
- Demo-verification execution can call `order` and Swing reversal protection can call `close`, always single-attempt.

The link waits up to 200 seconds. Connect timeout is 20 seconds; reads and mutations have 30-second total/read timeouts and 30-second write timeout. One retry is allowed only for a transport-failed GET. Linking and mutations are never automatically retried. Redirects and OkHttp connection retries are disabled.

A new token is saved only after the gateway account read verifies the same login/server and does not explicitly report disconnection. The token is held in Android Keystore-backed encrypted preferences. Passwords are neither stored nor put in saved instance state. Temporary read failures retain the token; HTTP 401/403 removes it. Connected is never inferred from a token alone.

## Scanner behavior

- The user must explicitly enable Auto Scanner and press Start.
- It stops when leaving Scanner, backgrounding the app or changing account.
- Exact broker symbol syntax is required, including suffixes such as `.m`; no catalogue or substitute symbol is invented.
- Sequential quote reads run five seconds after the previous cycle. Recent broker ticks seed history when available; otherwise real polling warms up for at least 40 samples spanning three minutes.
- Local ta4j EMA9/26 + RSI14 analysis requires two consecutive entry confirmations. Swing close protection requires an Eaower12-owned losing position, three opposite confirmations and five minutes since first observation. A profitable position is never closed by this rule.
- Configured trade count is validated at 1–50 and never silently clamped. Day/scalp calculate levels; Swing intentionally omits SL/TP. Supplied levels are not relaxed before submission.
- Broker-confirmed retcodes only increment the visible execution count. An ambiguous order stops the scanner and is never retried.

### Execution lock

Default is always `ExecutionMode.LOCKED`: analysis can run, but orders cannot. The user can explicitly enable **Demo test execution** only after a fresh account read returns `trade_mode = 0` and the same connected account. Real (`2`), contest (`1`), disconnected and unknown account types remain blocked. The unlock is in memory only and resets on process restart. No real-account order path is enabled by this project.

The separate demo-verification mode is for capturing and verifying actual gateway order/close response formats. Do not treat a successful compilation or a demo test as verification of live trading.

## News

`GET https://tradenestea.com/admin/api/news.php` supplies real calendar events. The parser accepts documented event arrays/day groups, validates timestamps, deduplicates IDs, rejects provider notices and displays Africa/Johannesburg (SAST) times with currency flags. Viewing the calendar never triggers trading. Failed refreshes retain the last successfully loaded events and show an error.

## Tests

Run `./gradlew testDebugUnitTest` for JVM tests covering default lockout, demo-only unlocking, real/contest/unknown/disconnected blocking, account matching, exact symbols, configured trade counts, entry/reversal guards, broker confirmation, warm-up, timeouts and SAST calendar parsing.

Compilation and JVM tests do not prove phone rendering, installed-app behavior, a broker connection or order execution. Those require the complete Android SDK/device and a personal demo account. No live order is used by the test suite.
