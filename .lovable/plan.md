# MT5 Existing-Account Recovery: Findings and Safe Fix

## Investigation findings

- Main and Android MT5 account screens share `src/components/mt5-connection.tsx` and `src/lib/mt5-service.ts`; reconnect already posts through the PHP proxy using the saved personal token and the password in a JSON body.
- Existing accounts can still reach the new-account path: adding a login does not first match it against the saved login/server, and an expired-token switch explicitly clears reconnect mode before opening the add-account form.
- **Critical data-loss path:** `hosting/mt5/mt5_gateways.php` handles a duplicate `POST ?a=link` response (409) by validating the broker password, listing accounts, deleting the matching gateway account, and registering it again. This can replace the account ID and token. `hosting/mt5/mt5_gateway.test.js` currently asserts this unsafe behavior.
- The supplied Python gateway already rejects duplicate account creation with 409 under its account lock. Its `/reconnect` endpoint authenticates the existing token, resolves the same account ID, and starts/logs into that account without deletion or token replacement. Its worker status is runtime state; after a gateway restart, a saved-account read attempts vault-based recovery, returning 409 for manual reconnect when the saved password is absent and 503 for some vault failures.
- The app shows reconnect for 409/manual-reconnect errors, but treats 503 and 505 as generic unavailable errors. Saved-account checks during restore/switch/refresh also compare login without consistently checking server.
- No supplied app, PHP, Python gateway, or worker source explicitly creates HTTP 505. The PHP proxy forwards nonzero upstream HTTP statuses; the gateway proxy forwards worker response statuses. Without a real 505 response, timestamp, and matching gateway/proxy logs, its originating hop cannot be identified safely.
- At 11:30 UTC on 8 Dec 2026, the reachable `gateway.tradenestea.com/healthz` and PHP health endpoint both reported **21 saved accounts and 21 running workers**, not the reported 145/0. This suggests the report may describe another instance or an earlier state; confirm the target before deployment.

## Proposed non-destructive changes

1. Remove the PHP 409 delete/re-register fallback. A duplicate link must remain a conflict and must never delete, recreate, reassign, or rotate an existing account. Remove the obsolete direct broker-password check from this path.
2. In the shared account screen, match an intentional add against saved login plus server before linking. Restore with its existing token when healthy; use only `POST ?a=reconnect` with that token when the gateway confirms manual reconnection is needed. A 401/403 token rejection must not fall through to `link` or mint a replacement token.
3. Keep `link` exclusive to genuinely new accounts; treat duplicate 409 as recovery guidance, never retry it. Add a precise reconnect state for gateway-declared vault/manual-reconnect cases, without mislabeling general capacity/startup failures.
4. Verify the account read after reconnect against the saved login and server before showing Connected. Keep existing account ID/token unchanged and prevent concurrent duplicate registration/worker starts.
5. Replace the PHP test that currently requires deletion with regression tests proving duplicate link causes no delete/create retry and reconnect preserves the existing token/account. Add shared-screen tests for restore, 409/503 handling, expired-token separation, server mismatch, and no link call during recovery.
6. Trace 505 using a sanitized request timestamp, endpoint/action, status, upstream hop, and response trace header—never tokens, passwords, or admin keys. Do not retry link/reconnect on 505. If the deployed Python source differs from the supplied source, make only the necessary compatibility fix there.

## Safety boundaries and deployment dependency

No account records, ownership, database, credentials, or tokens will be reset, deleted, reassigned, or regenerated. The checked-in PHP proxy can be fixed here; the externally hosted PHP file must then be uploaded. The Python gateway source is user-supplied rather than checked into the project. Confirm the intended instance because its current health counts differ from the reported 145/0 before applying or testing deployment changes.
