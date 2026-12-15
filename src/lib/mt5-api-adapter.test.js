import { test, expect } from 'bun:test';
import api from '../../public/mt5-api.js';
import { resolveMT5Session, savedFromLinked } from './mt5-session';
import { MT5GatewayError } from './mt5-service';

const S = 'c'.repeat(64);
const H = api.makeHandle(S, 'acc7');
const json = (b, status = 200) => new Response(JSON.stringify(b), { status });

test('robot paths map to the new endpoints for the selected account', () => {
  expect(api.route('positions', 'GET', null, 'acc7').url).toBe('https://tradenestea.com/admin/api/mt5/positions.php');
  expect(api.route('quote/US30.std', 'GET', null, 'acc7').url).toBe('https://tradenestea.com/admin/api/mt5/quote.php?symbol=US30.std');
  expect(api.route('ticks/XAUUSD.m', 'GET', null, 'acc7').url).toBe('https://tradenestea.com/admin/api/mt5/ticks.php?symbol=XAUUSD.m');
  expect(api.route('close', 'POST', { ticket: 5 }, 'acc7').body).toEqual({ ticket: 5, action: 'close' });
  expect(api.route('me', 'DELETE', null, 'acc7')).toEqual({ url: 'https://tradenestea.com/admin/api/mt5/disconnect.php', method: 'POST', body: { accountId: 'acc7' } });
  expect(api.route('admin/accounts', 'GET', null, 'acc7')).toBeNull();
});

test('adapter returns the gateway payload and old-style error detail', async () => {
  const sent = [];
  const ok = await api.fetch(H, 'order', { method: 'POST', body: JSON.stringify({ symbol: 'X', sl: 1, tp: 2 }) }, async (url, init) => { sent.push({ url, init }); return json({ success: true, data: { retcode: 10009 } }); });
  expect(await ok.json()).toEqual({ retcode: 10009 });
  expect(sent[0].init.headers.Authorization).toBe(`Bearer ${S}`);
  expect(JSON.parse(sent[0].init.body)).toEqual({ symbol: 'X', sl: 1, tp: 2, action: 'order' });
  const bad = await api.fetch(H, 'positions', {}, async () => json({ success: false, data: { detail: 'MT5 worker is offline.' } }, 409));
  expect(bad.status).toBe(409);
  expect((await bad.json()).detail).toBe('MT5 worker is offline.');
  const internal = await api.fetch(H, 'order', { method: 'POST', body: '{}' }, async () => json({ success: false, data: { detail: { message: 'MT5 order_send returned no result.', mt5_error: { code: -2, message: 'Terminal: Invalid argument' } } } }, 500));
  expect((await internal.json()).detail).toBe('MT5 order_send returned no result. (Terminal: Invalid argument)');
  const legacy = await api.fetch('old-token', 'positions', {}, async () => { throw new Error('must not call'); });
  expect(legacy.status).toBe(401);
});

test('an expired saved session is replaced silently from the licence', async () => {
  const service = {
    accounts: async () => { throw new MT5GatewayError(401, 'expired'); },
    session: async key => { expect(key).toBe('MOB-1'); return S; },
  };
  const result = await resolveMT5Session(service, [{ token: api.makeHandle('d'.repeat(64), 'acc7'), login: 1, server: 's' }], ['MOB-1']);
  expect(result).toEqual({ session: S, needsEmail: false, error: null });
  expect(savedFromLinked(S, [{ accountId: 'acc7', login: 1, server: 's' }], [])[0].token).toBe(H);
});

test('an unlinked licence asks for email confirmation instead of failing', async () => {
  const service = { accounts: async () => [], session: async () => { throw new MT5GatewayError(409, 'x', 'EMAIL_VERIFICATION_REQUIRED'); } };
  expect(await resolveMT5Session(service, [], ['MOB-1'])).toEqual({ session: null, needsEmail: true, error: null });
});
