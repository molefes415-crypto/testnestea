import { test, expect } from 'bun:test';
import {
  createMT5Service,
  findSavedMT5Account,
  isMT5Disconnected,
  isMT5SessionExpired,
  isMT5TemporaryUnavailable,
  MT5GatewayError,
} from './mt5-service';

function jsonResponse(body, status = 200, headers = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', ...headers },
  });
}

test('reconnect sends the existing token header and password body without admin credentials', async () => {
  const calls = [];
  const service = createMT5Service(async (input, init) => {
    calls.push({ input, init });
    return jsonResponse({ connected: true });
  });

  await service.reconnect('saved-token-a', 'broker-password-a');

  expect(calls).toHaveLength(1);
  const call = calls[0];
  expect(new URL(String(call.input)).searchParams.get('a')).toBe('reconnect');
  expect(new Headers(call.init.headers).get('X-MT5-Token')).toBe('saved-token-a');
  expect(JSON.parse(call.init.body)).toEqual({ password: 'broker-password-a' });
  expect(call.init.credentials).toBe('omit');
  expect(new Headers(call.init.headers).get('X-Admin-Key')).toBeNull();
});

test('a duplicate link remains a 409 recovery case and is never retried as registration', async () => {
  const calls = [];
  const service = createMT5Service(async (input, init) => {
    calls.push({ input, init });
    return jsonResponse({ code: 'ACCOUNT_ALREADY_REGISTERED', detail: 'Restore the saved account.' }, 409);
  });
  let failure;

  try {
    await service.connect(
      { server: 'Broker-Live', accountNumber: '123456', password: 'broker-password' },
      { email: 'client@example.com', admin_id: 'mentor-1' },
    );
  } catch (error) {
    failure = error;
  }

  expect(calls).toHaveLength(1);
  expect(new URL(String(calls[0].input)).searchParams.get('a')).toBe('link');
  expect(failure).toBeInstanceOf(MT5GatewayError);
  expect(failure.status).toBe(409);
  expect(failure.code).toBe('ACCOUNT_ALREADY_REGISTERED');
  expect(isMT5Disconnected(failure)).toBe(true);
});

test('saved account lookup requires both login and broker server', () => {
  const accounts = [
    { login: 123456, server: 'Broker-Live-1', token: 'token-one' },
    { login: 123456, server: 'Broker-Live-2', token: 'token-two' },
  ];

  expect(findSavedMT5Account(accounts, 123456, ' broker-live-1 ')?.token).toBe('token-one');
  expect(findSavedMT5Account(accounts, 123456, 'Broker-Live-3')).toBeUndefined();
  expect(findSavedMT5Account(accounts, 654321, 'Broker-Live-1')).toBeUndefined();
});

test('separate customers reconnect independently with their own tokens and passwords', async () => {
  const calls = [];
  const service = createMT5Service(async (input, init) => {
    calls.push({ input, init });
    return jsonResponse({ connected: true });
  });

  await Promise.all([
    service.reconnect('customer-token-a', 'password-a'),
    service.reconnect('customer-token-b', 'password-b'),
  ]);

  expect(calls).toHaveLength(2);
  const credentials = calls.map(call => ({
    token: new Headers(call.init.headers).get('X-MT5-Token'),
    password: JSON.parse(call.init.body).password,
  }));
  expect(credentials).toEqual([
    { token: 'customer-token-a', password: 'password-a' },
    { token: 'customer-token-b', password: 'password-b' },
  ]);
});

test('invalid saved tokens report authentication failure without replacement', async () => {
  const service = createMT5Service(async () => jsonResponse({ detail: 'Invalid client token.' }, 401));
  let failure;

  try {
    await service.reconnect('expired-token', 'broker-password');
  } catch (error) {
    failure = error;
  }

  expect(failure).toBeInstanceOf(MT5GatewayError);
  expect(failure.status).toBe(401);
  expect(isMT5SessionExpired(failure)).toBe(true);
  expect(isMT5Disconnected(failure)).toBe(false);
});

test('temporary 503 responses are distinguished for retry without changing account identity', async () => {
  const service = createMT5Service(async () => jsonResponse({ detail: 'Worker is temporarily unavailable.' }, 503));
  let failure;

  try {
    await service.reconnect('saved-token', 'broker-password');
  } catch (error) {
    failure = error;
  }

  expect(failure).toBeInstanceOf(MT5GatewayError);
  expect(failure.status).toBe(503);
  expect(isMT5TemporaryUnavailable(failure)).toBe(true);
  expect(isMT5SessionExpired(failure)).toBe(false);
});

test('HTTP 505 preserves the actual detail and safe trace reference', async () => {
  const service = createMT5Service(async () => jsonResponse(
    { detail: 'Unsupported gateway protocol.' },
    505,
    { 'X-MT5-Proxy-Request-ID': 'ab12cd34ef56' },
  ));
  let failure;

  try {
    await service.reconnect('saved-token', 'broker-password');
  } catch (error) {
    failure = error;
  }

  expect(failure).toBeInstanceOf(MT5GatewayError);
  expect(failure.status).toBe(505);
  expect(isMT5TemporaryUnavailable(failure)).toBe(false);
  expect(failure.message).toContain('Unsupported gateway protocol.');
  expect(failure.message).toContain('ab12cd34ef56');
  expect(failure.message).not.toContain('saved-token');
  expect(failure.message).not.toContain('broker-password');
});