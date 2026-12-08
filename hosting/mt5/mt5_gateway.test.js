import { test, expect } from 'bun:test';
import { readFileSync } from 'node:fs';

const source = readFileSync(new URL('./mt5_gateways.php', import.meta.url), 'utf8');
const linkStart = source.indexOf('// ====== LINK:');
const reconnectStart = source.indexOf('// ====== RECONNECT:');
const proxyStart = source.indexOf('// ====== PROXY:');
const linkBlock = source.slice(linkStart, reconnectStart);
const reconnectBlock = source.slice(reconnectStart, proxyStart);
const duplicateBlock = linkBlock.slice(linkBlock.indexOf("if ($st === 409)"));

test('MT5 linking remains free and submits the broker server with the login', () => {
  expect(source).not.toMatch(/is_active_subscriber|CHECK_SUBSCRIPTION_URL|Subscription not active/);
  expect(linkBlock).toContain("gw('POST', '/admin/accounts', $adminHdr, $payload, 220)");
  expect(linkBlock).toContain("'server' => $server");
});

test('duplicate linking returns a structured recovery conflict', () => {
  expect(duplicateBlock).toContain("'code' => 'ACCOUNT_ALREADY_REGISTERED'");
  expect(duplicateBlock).toContain('No account, owner or token was changed.');
  expect(duplicateBlock).toContain("], 409)");
});

test('duplicate linking preserves the original account record and account ID', () => {
  expect(duplicateBlock).not.toContain("gw('DELETE'");
  expect(duplicateBlock).not.toContain("'/admin/accounts/'");
  expect(duplicateBlock).not.toContain("gw('GET', '/admin/accounts'");
  expect(duplicateBlock).not.toContain("gw('POST', '/admin/accounts'");
  expect(duplicateBlock).not.toContain("'account_id'");
});

test('duplicate linking never replaces or returns a different client token', () => {
  expect(duplicateBlock).not.toContain("'token'");
  expect(duplicateBlock).not.toContain('broker_password_ok');
  expect(duplicateBlock).not.toContain('mt5.mtapi.io');
});

test('a wrong reconnect password cannot delete or recreate an account', () => {
  expect(reconnectBlock).toContain("gw('POST', '/reconnect'");
  expect(reconnectBlock).toContain('out($raw, $st)');
  expect(reconnectBlock).not.toContain("gw('DELETE'");
  expect(reconnectBlock).not.toContain("gw('POST', '/admin/accounts'");
});

test('expired or missing personal tokens never fall through to admin account creation', () => {
  expect(reconnectBlock).toContain("if ($token === '') out(['detail' => 'Missing token'], 401)");
  expect(reconnectBlock).not.toContain('ADMIN_KEY');
  expect(reconnectBlock).not.toContain('/admin/accounts');
  expect(reconnectBlock).not.toContain("'link'");
});

test('different broker servers are forwarded as part of the account identity', () => {
  expect(linkBlock).toContain("'server' => $server");
  expect(linkBlock).not.toMatch(/\$existing\['login'\].*\$login/);
});

test('each customer reconnects with their own existing personal token', () => {
  expect(reconnectBlock).toContain("$_SERVER['HTTP_X_MT5_TOKEN']");
  expect(reconnectBlock).toContain("'Authorization: Bearer ' . $token");
  expect(reconnectBlock).not.toContain('ADMIN_KEY');
});

test('gateway restart recovery uses the same saved-account reconnect endpoint', () => {
  expect(reconnectBlock).toContain("gw('POST', '/reconnect'");
  expect(reconnectBlock).not.toContain("gw('DELETE'");
  expect(reconnectBlock).not.toContain("gw('POST', '/admin/accounts'");
});

test('failed worker startup status and response are forwarded without account cleanup', () => {
  expect(reconnectBlock).toContain('out($raw, $st)');
  expect(reconnectBlock).not.toContain("gw('DELETE'");
  expect(reconnectBlock).not.toContain("gw('POST', '/admin/accounts'");
});

test('HTTP 505 diagnostics capture upstream trace metadata without credentials or response bodies', () => {
  const start = source.indexOf("if ($st === 505)");
  const end = source.indexOf('\n    curl_close($ch);', start);
  const diagnostics = source.slice(start, end);
  expect(diagnostics).toContain("header('X-MT5-Proxy-Request-ID: '");
  expect(diagnostics).toContain("'upstream_host'");
  expect(diagnostics).toContain("'upstream_path'");
  expect(diagnostics).toContain("'response_trace_headers'");
  expect(diagnostics).toContain("error_log('[mt5-proxy] upstream HTTP 505 '");
  expect(diagnostics).not.toContain('$body');
  expect(diagnostics).not.toContain('$token');
  expect(diagnostics).not.toContain('$password');
});