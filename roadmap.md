# TradeNest EA second Android app

- [x] Skip unread licence-signal backlogs on Start and persist per-robot once-only receipts in both apps; validate backlog, duplicate/reopen, restart and storage-failure safeguards.

- [x] Match shared Android/iOS MetaTrader cards to the video wallet stack and add Android-only read-only open trades in transaction-history rows; 37 regression tests and three phone sizes verify expansion, account selection, Android sidebar handoff and read-back with zero trading writes. Broker readings use fixtures; installed Android/iOS and live broker verification require a personal session/device.

- [x] Fit Android Card Interfaces 1–3 to the viewport without page scrolling, preserve full robot images, and restore only Circle Interface 4; keep trading handlers unchanged.

- [x] Remove the Android top menu strip and route swipes to the actual right-side navigation; keep a floating bottom-right menu button. Checks at 360px/412px confirm Settings navigation, swipe/Escape closing, focus return and vertical-gesture isolation; ten Android tests pass. Installed-device swipe behavior is not verified here.
- [x] Fix chart screenshot selection in the Android WebView: corrected the supplied MainActivity so gallery return no longer reloads the page, retained its existing UI/PayFast/picker behavior, and added session-only scanner/image recovery. Seven web tests, three native lifecycle regression tests and phone-sized upload/reload/clear browser checks pass.
- [ ] Compile and verify the corrected WebView APK on an installed Android phone — requires the complete Android Studio project and a physical/emulated device; only MainActivity and the manifest were supplied here.
- [x] Redesign the Android sidebar as a right-side neon workspace with angular branding, numbered navigation and compact action tiles; 360px, 390px and desktop alignment, Settings/Home/Add New EA and Escape/focus checks pass. Trading unchanged; live scanner not tested.

- [x] Replace the Android Home pill with an accessible sidebar; remove the marked interface shortcuts, Quotes heading and scanner extras while leaving MetaTrader and trading handlers unchanged. Phone navigation, Escape/focus, scanner upload and three page tests passed; no live trading tested.
- [x] Use the uploaded TRADENEST_EA_pasted.html as the functional base for a separate Android-phone-only app; it is served on the existing tradenestea.app domain at https://tradnestea.app/android (no separate host, no DNS work).
- [x] Serve the Android app page at the clean /android address with its own document, scripts and styles; the main app at / is unchanged.
- [x] Apply the supplied Settings, Neural Scanner, four card interfaces and circular Interface 4 layouts in /android only; phone-size presentation, interface/theme selection, background upload, Quotes navigation and chart upload checks pass. Exact pixel identity and signed-in live trading were not verified.
- [x] Leave MetaTrader unchanged, as confirmed by the user.
- [ ] Build and verify the Android WebView shell, external PayFast return handling, back navigation and offline/error states in a separate packaging task; this request changes the web screens only.

# MT5 gateway connection

- [ ] Prove one shared customer identity across independently issued mentor licences before migration. The limit is THREE MT5 accounts total per verified customer, not per key/mentor. Available portal code stores subscriptions by admin_id + email and signed payment receipts by mentor/email; neither proves email ownership or a global customer ID. No direct portal MySQL connection is available here. Await portal table inventory, complete subscriptions structure and customer-verification/assignment source; do not merge by labels, device IDs or unverified email.

- [ ] Migrate all MT5 consumers to `/admin/api/mt5/` without UI/login/account changes — supplied PHP reviewed; do not cut over yet. Required PHP changes: CORS/OPTIONS before method/auth checks, mentor-licence-verified customer mapping without a new login, up to three accounts with owner-scoped explicit selection, account-scoped updates/unlink, verified broker login before Connected, and preserved Bridge errors. All eleven live OPTIONS checks lack CORS headers (health 200, others 405). `common.php` requires existing `mt5_sessions` and selects one account; `connect.php` rejects any second account; reconnect updates all customer rows. Uploaded `symbols.php` forwards GET `api/symbols`; `trade.php` forwards the JSON body unchanged to POST `api/order`, with HTTP-only success wrapping, no execution validation or modify/close mapping. Supplied licence verifier checks key existence, revoked status and expiry only; email/deviceId are echoed, not verified or bound, used=1 does not prove ownership, and app sends device_id rather than deviceId. Do not derive customer UUID from these fields or assume licence owner_id is the customer. Await authoritative licence-to-customer mapping, MT5 table definitions/customer-session source and Bridge order/symbol response contracts; no application/PHP/Gateway/account/token changes made.

- [x] Fix existing-account relinking safely: match login + server, recover with the saved token and `/reconnect`, remove PHP duplicate deletion/re-registration, and add credential-free 505 trace diagnostics. Thirty-five tests and simulated mobile recovery/retry/invalid-token flows pass; no customer records or tokens were changed.

- [x] Restore disconnected saved MT5 accounts through POST `?a=reconnect` with the existing personal token and JSON password, never `link`; shared `/mt5` screen covers both the main app and `/android`. Thirty connection/sharing tests, PHP syntax and phone-sized end-to-end reconnect flows pass with zero link calls and unchanged tokens.
- [ ] Deploy `hosting/mt5/mt5_gateways.php` to `admin/api/`, verify a real disconnected broker session, and trace a live 505 — requires PHP hosting access, the client's MT5 session, and confirmation of the correct gateway instance because the reported 145/0 count differed from the reachable 21/21 health result; no live reconnect was attempted here.

- [x] Correct Android subscription pop-up, full page and payment helper creation/status/access addresses to the existing portal PHP APIs; retain trusted Cloud checkout launch and optional cancellation. Deliver updated pop-up; installed-device checkout still requires Android project and a payment.

- [x] Deliver standalone Android Kotlin News-only Fundamentals kit with tappable event automation panel, flags, SAST calendar, personal-token PHP gateway, 200-second linking timeout and local scanner; core Kotlin compiles, 15 Kotlin and 10 server regression tests pass. Clean source ZIP prepared. Compose compilation/device rendering and live trading remain unverified without the complete Android project/demo session; publish the new automation adapter before using it from Android.

- [x] Match the supplied light subscription-page reference in the native Android replacement, retaining the existing R580 monthly PayFast plan and verified mentor activation; additional reference plans and prices are not introduced. Android compilation and device rendering require the complete Android Studio project.

- [x] Prepare red-glass native SubscriptionScreen.kt replacement with R580 PayFast browser checkout, saved email/mentor/payment reference and verified access checks. Native compilation, installed-device rendering and real payment verification require the complete Android Studio project and an installed device.

- [x] Prepare mentor-specific paid-client activation without slot consumption, signed idempotent PHP callback, separate Paid Emails count, mandatory checkout mentor identity and portal-only access checks. Eleven payment tests, four mobile tests and PHP signature/isolation/zero-slot tests pass; running app rejects incomplete ITNs.
- [ ] Deploy the new PHP callback and updated mentor page, run portal-payments.sql, configure the matching shared signing secret, publish and verify a real PayFast payment/installed mobile return — requires hosting access, shared secret setup and a real payment; full live activation is not yet verified.

- [x] Replace checkout with supplied PayFast Pay Now form and receiver, R580 monthly subscription, unique references and unchanged ITN safeguards; nine checkout/ITN and four mobile-return tests pass. Real provider checkout and installed-device return remain unverified.

- [x] Prepare complete PHP checkout, ITN relay, status and mobile return server, per-checkout references and native handlers; 14 tests and PHP syntax checks pass. Controlled Android/iPhone browser returns verified; installed app and real payment checks remain blocked below.
- [ ] Deploy PHP payment files and test installed Android/iOS payment return — requires hosting upload access, installed mobile apps and a real/sandbox PayFast payment.

- [x] Prepare Render ITN relay and hardened payment verification with tests and deployment instructions; forged payment rejected by the running receiver, relay tests pass.
- [ ] Deploy Render ITN server and verify a real PayFast payment — requires Render deployment access and a sandbox/real transaction.

- [x] Add one transport-only recovery attempt for news arming/preparation reads, credential-free connection diagnostics and automatic removal of recovered status errors; gateway health currently passes. Live personal-account scheduling remains unverified.

- [x] Switch Fundamentals to the new portal calendar with documented timestamps and SAST groups; ten calendar/automation tests pass and browser confirms the false API-key event is removed without errors.
- [x] Verify live new-calendar events — portal and app return 357 real events; browser confirms today's 13:00 GBP speech and tomorrow's 23:30 NZD release in SAST. Fixed unzoned SAST parsing, invalidated mis-timed cache rows, and passed twelve calendar/automation tests; no trades requested.

- [x] Float robot progress over the interface without layout movement; remove visible preparation counters and duplicate neutral analysis while keeping verified connection, genuine execution states and strategy-history checks.
- [ ] Analyze immediately on a first-ever Start — requires a documented broker historical-price endpoint; current quote-only gateway cannot supply the strategy's existing minimum history immediately.

- [x] Consolidate chart signal levels, confidence, diagnostics and news context into the shared top scanning box; remove bottom signal and diagnostics cards without changing analysis or trading rules.

- [x] Provide Android image-free automatic-trading prompt and reference-style top scanning box driven by actual Start, quote-analysis and execution states; 18 tests pass and controlled desktop/phone Start confirms visible readiness, no image requirement, dismissal and no runtime errors. Native implementation and real broker execution remain unverified.

- [x] Reduce automatic scan overhead: coalesce overlapping symbol reads, remove per-symbol sleep, evaluate every five seconds, keep recent in-memory quotes across Stop/Start, and show measurable warm-up progress. Initial three-minute strategy history remains necessary; immediate historical analysis needs a documented candle endpoint from the external gateway host.

- [x] Retain selected sessions during temporary gateway failures, automatically recheck unavailable accounts while visible and on return, and retry scanner reads once without retrying orders. Genuine token rejection still requires login; real client session remains unavailable for live verification.

- [x] Align local Start with the account-read contract (optional connected flag, explicit false rejected); surface failed account checks and distinguish account/session 404 from unavailable PHP hosting. Live gateway health passes; personal account verification still requires the client's session.

- [x] Move robot auto-analysis into the app with local EMA/RSI quote-trend analysis, direct MT5 verification on Start and PHP gateway orders; cloud scan jobs disabled. Controlled browser test starts with cloud endpoints unavailable and sends ten XAUUSD.m orders at 0.01 lots without errors; 17 tests pass. Real broker execution remains unverified; app must stay open, and this is not the H1 MASTER/AI/news strategy.

- [x] Prevent failed robot sync from enabling local trading/countdowns; require explicit server running confirmation and distinguish server connectivity errors from browser CORS errors. Live robot session verification remains unavailable without a personal MT5 session.

- [x] Resolve paused-database blocker for Automate News — Cloud resumed and healthy; private schedule/order schema applied and browser access revoked, verified through database reads; five safety tests pass. No order placed.
- [x] Add tappable news-event automation panel with exact symbols, lots, trade count, seconds/minutes lead time and cancel/status controls; browser validates 10 trades, exact XAUUSD.m selection, 5-minute timing, modal closing and disconnected-account block on mobile/desktop.
- [x] Register the published signed Inngest news workflow — registration returned HTTP 200, Successfully registered; signed preview and production discovery both report one function. Unsigned HTTP 401 is expected SDK protection, not an offline service.
- [x] Fix news automation rejecting account reads with omitted optional connected flags across arming, preparation and execution; explicit disconnection and account mismatches remain blocked. Added visible errors and five-second status refresh; fourteen tests and panel checks pass.
- [ ] Verify secure AI-directed closed-app news execution — live client scheduling and broker execution still require a personal MT5 test session and publishing the correction; no live job or order created during checks.

- [x] Match Fundamentals with market-session flags and calendar periods; redesign chart scanner with pill selectors and upload area, and add Fundamentals beside Performance. Two session tests pass; browser verifies real calendar, filters, image upload preview, ICT/M15 selectors, Chart/News switching, no unsolicited analysis and mobile navigation with no runtime errors. Existing live broker/AI execution is unchanged and not retested with a real account.

- [x] Keep floating profits moving through independent one-second broker position reads without clearing the card or repeatedly loading history; ten tests pass and mobile browser fixtures show +8.21 with four position reads and only one history read. Session removal clears old values. Real broker timing remains unverified without a personal MT5 session; gateway has no documented tick stream.

- [x] Remove the oversized decades-long history request and use the documented default range; request regression test and fixture navigation pass. Live gateway 500 resolution remains unverified without its personal session.
- [ ] Retrieve verified lifetime account earnings — host must provide a supported full-history range or pagination contract; default history coverage is not lifetime earnings.

- [x] Show entire account trade history and realised earnings, including manual trades and fees but excluding deposits; missing position references no longer block account earnings. Seventeen tests pass; fixture browser verifies all six deals, net earnings 955 and win rate 66.7%. Real broker history coverage remains unverified.

- [x] Correct refresh flicker and separate floating profit from swap in Performance; delayed-refresh browser checks retain the card and positive profit, session removal clears old data, and six calculation tests pass. Live profit comparison still requires the broker session.

- [x] Add Performance beside Home with the shared account card, open positions, bot-only closed history, net earnings, win rate and losses; seven calculation/account tests and desktop/mobile navigation checks passed using fixtures without placing trades.
- [ ] Verify Performance against a real connected broker account — no personal MT5 session is available in this sandbox; actual broker positions/history remain unverified and totals are limited to returned history.

- [x] Finish the fundamentals page with live calendar filters, SAST times, forecast/previous/actual values and manually requested AI outlook; real calendar returned 101 events, AI returned three outlooks, desktop/mobile checks passed, and Settings navigation passed with a fixture profile. Viewing news never triggers trades.
- [x] Feed selected-account live bid/ask and sampled quotes into manual and automatic AI scans; exact-symbol/account-switch tests pass, browser quote-to-scanner fixtures pass, and a real AI request returned NEUTRAL. Real broker scanning remains unverified without an available MT5 session.
- [ ] Load the full broker symbol catalogue and historical candles — the supplied single-file gateway documents neither endpoint; needs the host's supported contract.

- [x] Add only Apple Wallet scroll-linked depth, overlap and selection motion; fixture-tested scrolling, switching, unlinking, mobile fit and reduced-motion support with unchanged account appearance and gateway logic.

- [x] Keep the selected main account above a swipe-up saved-account chooser (fixture-tested mobile scrolling, stationary main account, switching and unlinking).

- [x] Restyle logged-in accounts as an overlapping Apple Wallet stack; verified with fixture accounts on desktop/mobile, including switching, unlinking and add/back navigation (live broker access remains unverified).

- [x] Add neon to the MT5 account cards: glowing accent edges and sheen, lit account number, pulsing green connected glow, red-lit Demo/Live (browser-tested with fixtures at 1280x1800).

- [x] Map the seven debit-card reference positions to broker name/logo, balance/equity/margin, holder, first four login digits, account type and colored connection status.

- [x] Make Demo ribbons red, Live ribbons black with red border lines, and connected check circles green.

- [x] Apply theme-aware blurred glass, shared backgrounds, box-free logos, and pill navigation (verified together on mobile and desktop with fixture accounts).

- [x] Match the supplied MT5 account-list layout with dark blocks and broker logos; + opens login and verified login returns to accounts (browser-tested with fixtures; live broker login remains unverified).

- [x] Restore the neon MT5 ACCOUNT / MT5 Login Details appearance.
- [x] Implement uploaded single-file link/account/proxy contract; never persist the password.
- [x] Remove obsolete multi-file gateway blocker and test contract/error handling.
- [x] Review Claude troubleshooting notes; verify gateway health and browser access without resetting accounts.
- [x] Preserve gateway rejection status and distinguish blocked browser requests from broker failures.
- [x] Prepare corrected PHP gateway without subscription checks, retaining personal-token access and rejecting unsafe account replacement.
- [ ] Deploy free MT5 linking — upload the corrected mt5_gateways.php to the PHP host; this workspace cannot deploy to that host.
- [ ] Verify live JustMarkets connection and account reads — both website origins now pass; subscription-gated linking and unavailable demo credentials prevent verification.
- [ ] Connect live trading to the main app — wait for a reachable gateway and verified demo connection; the existing app trade path remains disabled.
- [x] Always-on server robot (start/stop from app, 5-min scans, auto-arms high-impact news)
- [ ] Verify robot live trade — needs publish and a running client account
