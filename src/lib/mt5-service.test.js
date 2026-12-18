import { test, expect } from 'bun:test';
import { createMT5Service, findSavedMT5Account, isMT5Disconnected, isMT5SessionExpired, isMT5TemporaryUnavailable, MT5GatewayError } from './mt5-service';
import { makeMT5Handle, parseMT5Handle } from './mt5-contract';

const SESSION_A = 'a'.repeat(64);
const SESSION_B = 'b'.repeat(64);
const A = makeMT5Handle(SESSION_A, 'acc1');
const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
const capture = (reply) => { const calls = []; const service = createMT5Service(async (input, init) => { calls.push({ url: String(input), init, headers: new Headers(init.headers), body: init.body ? JSON.parse(init.body) : undefined }); return reply(String(input), init); }); return { calls, service }; };

test('account reads send the MT5 session and the selected account only, never an admin key', async () => {
  const { calls, service } = capture(() => json({ success: true, data: { login: 123456, balance: 10, server: 'JustMarkets-Demo' } }));
  expect((await service.account(A)).login).toBe(123456);
  expect(calls[0].url).toBe('https://tradenestea.com/admin/api/mt5/account.php');
  expect(calls[0].headers.get('Authorization')).toBe(`Bearer ${SESSION_A}`);
  expect(calls[0].headers.get('X-MT5-Account')).toBe('acc1');
  expect(calls[0].headers.get('X-Admin-Key')).toBeNull();
  expect(calls[0].init.credentials).toBe('omit');
});

test('old-system tokens are rejected without any request', async () => {
  const { calls, service } = capture(() => json({}));
  await expect(service.account('legacy-gateway-token')).rejects.toThrow('old system');
  expect(calls).toHaveLength(0);
  expect(parseMT5Handle('v2~short~acc1')).toBeNull();
});

test('first-time connect uses connect.php with the session and returns a handle for that account', async () => {
  const { calls, service } = capture(() => json({ success: true, account: { accountId: 'acc9', login: 123456, server: 'Demo', connection_status: 'connected' } }));
  const result = await service.connect({ server: 'Demo', accountNumber: '123456', password: 'pw-secret' }, SESSION_A);
  expect(calls[0].url).toBe('https://tradenestea.com/admin/api/mt5/connect.php');
  expect(calls[0].body).toEqual({ login: 123456, password: 'pw-secret', server: 'Demo' });
  expect(calls[0].url.includes('pw-secret')).toBe(false);
  expect(result.token).toBe(makeMT5Handle(SESSION_A, 'acc9'));
});

test('a duplicate account stays a 409 and is never retried as registration', async () => {
  const { calls, service } = capture(() => json({ success: false, code: 'ACCOUNT_ALREADY_REGISTERED', message: 'The gateway already has this account. It was not replaced.' }, 409));
  const failure = await service.connect({ server: 'Demo', accountNumber: '123456', password: 'pw' }, SESSION_A).catch(e => e);
  expect(calls).toHaveLength(1);
  expect(failure).toBeInstanceOf(MT5GatewayError);
  expect(failure.code).toBe('ACCOUNT_ALREADY_REGISTERED');
  expect(isMT5Disconnected(failure)).toBe(true);
});

test('reconnect targets only the selected account and is never retried after a transport failure', async () => {
  let calls = 0;
  const sent = [];
  const service = createMT5Service(async (input, init) => { calls++; sent.push(JSON.parse(init.body)); throw new TypeError('Failed to fetch'); }, { retryReadFailures: true });
  await expect(service.reconnect(A, 'pw')).rejects.toThrow();
  expect(calls).toBe(1);
  expect(sent[0]).toEqual({ accountId: 'acc1', password: 'pw' });
});

test('orders go through trade.php once, with stops unchanged, after an exact-symbol quote', async () => {
  const { calls, service } = capture((url) => url.includes('quote.php') ? json({ success: true, data: { symbol: 'XAUUSD.m', bid: 1, ask: 2 } }) : json({ success: true, data: { retcode: 10009, ticket: 7 } }));
  const result = await service.trade(A, { symbol: 'XAUUSD.m', side: 'buy', volume: 0.01, sl: 1.5, tp: 9.25, comment: 'bot-auto' });
  expect(result.ticket).toBe(7);
  expect(calls[0].url).toBe('https://tradenestea.com/admin/api/mt5/quote.php?symbol=XAUUSD.m');
  expect(calls[1].url).toBe('https://tradenestea.com/admin/api/mt5/trade.php');
  expect(calls[1].body).toEqual({ symbol: 'XAUUSD.m', side: 'buy', volume: 0.01, sl: 1.5, tp: 9.25, comment: 'bot-auto', deviation: 20, action: 'order' });
});

test('an ambiguous order is never replayed, even with read retries on', async () => {
  let orders = 0;
  const service = createMT5Service(async (url, init) => {
    if (init.method === 'GET') return json({ success: true, data: { symbol: 'BTCUSD.m', bid: 100, ask: 101 } });
    orders++; throw new TypeError('Failed to fetch');
  }, { retryReadFailures: true });
  await expect(service.trade(A, { symbol: 'BTCUSD.m', side: 'buy', volume: 0.01, sl: 99, tp: 103, comment: 'News AI' })).rejects.toThrow();
  expect(orders).toBe(1);
});

test('reads retry once after a transport failure, but an expired session is not retried', async () => {
  let calls = 0;
  const flaky = createMT5Service(async () => { calls++; if (calls === 1) throw new TypeError('Failed to fetch'); return json({ success: true, data: { login: 1, balance: 2, server: 'S' } }); }, { retryReadFailures: true });
  expect((await flaky.account(A)).login).toBe(1);
  expect(calls).toBe(2);
  let rejected = 0;
  const expired = createMT5Service(async () => { rejected++; return json({ success: false, message: 'Session expired. Please sign in again.' }, 401); }, { retryReadFailures: true });
  const failure = await expired.account(A).catch(e => e);
  expect(rejected).toBe(1);
  expect(isMT5SessionExpired(failure)).toBe(true);
});

test('an explicitly disconnected account is not activated', async () => {
  const service = createMT5Service(async () => json({ success: true, data: { login: 1, balance: 2, server: 'S', connected: false } }));
  await expect(service.account(A)).rejects.toThrow('disconnected');
});

test('gateway errors keep their detail, are classified, and redact the password and session', async () => {
  const offline = createMT5Service(async () => json({ success: false, data: { detail: 'MT5 worker is offline. Reconnect the account.' } }, 409));
  expect(isMT5Disconnected(await offline.account(A).catch(e => e))).toBe(true);
  const busy = createMT5Service(async () => json({ success: false, message: 'Unavailable' }, 503));
  expect(isMT5TemporaryUnavailable(await busy.account(A).catch(e => e))).toBe(true);
  const reflected = createMT5Service(async () => json({ success: false, message: `Login failed pw-secret ${SESSION_A}` }, 502));
  const failure = await reflected.connect({ server: 'Demo', accountNumber: '1', password: 'pw-secret' }, SESSION_A).catch(e => e);
  expect(failure.message).not.toContain('pw-secret');
  expect(failure.message).not.toContain(SESSION_A);
  const internal = createMT5Service(async () => json({ success: false, data: { detail: { message: 'MT5 order_send returned no result.', mt5_error: { code: -2, message: 'Terminal: Invalid argument' } } } }, 500));
  await expect(internal.close(A, { ticket: 7 })).rejects.toThrow('MT5 order_send returned no result. (Terminal: Invalid argument)');
});

test('silent session asks for one-time email confirmation when the licence is not linked yet', async () => {
  const service = createMT5Service(async () => json({ success: false, code: 'EMAIL_VERIFICATION_REQUIRED', message: 'Confirm your email once.' }, 409));
  const failure = await service.session('MOB-1').catch(e => e);
  expect(failure.code).toBe('EMAIL_VERIFICATION_REQUIRED');
  const ok = createMT5Service(async () => json({ success: true, session: { token: SESSION_B } }));
  expect(await ok.session('MOB-1')).toBe(SESSION_B);
});

test('saved account lookup requires both login and broker server', () => {
  const accounts = [{ login: 123456, server: 'Broker-Live-1', token: 'one' }, { login: 123456, server: 'Broker-Live-2', token: 'two' }];
  expect(findSavedMT5Account(accounts, 123456, ' broker-live-1 ')?.token).toBe('one');
  expect(findSavedMT5Account(accounts, 123456, 'Broker-Live-3')).toBeUndefined();
});

test('a dropped connect or reconnect warns against a second attempt, and a 503 login failure shows its real reason', async () => {
  const dropped = createMT5Service(async () => { throw new TypeError('Failed to fetch'); });
  await expect(dropped.reconnect(A, 'pw-secret')).rejects.toThrow('Do not try again yet');
  const refused = createMT5Service(async () => json({ success: false, code: 'BRIDGE_REJECTED', upstreamStatus: 502, message: 'Invalid account or password.' }, 503));
  await expect(refused.reconnect(A, 'pw-secret')).rejects.toThrow('Invalid account or password.');
});
