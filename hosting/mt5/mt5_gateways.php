<?php
/**
 * mt5_gateways.php  — upload to  /admin/api/  on tradenestea.com
 *
 * Portal proxy between your app and the self-hosted MT5 gateway.
 *   GET  ?a=health            check portal -> gateway connection and admin key (no secrets shown)
 *   POST ?a=link              link a user's MT5 account (uses the admin key)
 *   POST ?a=reconnect         reconnect the token's existing account (no admin key)
 *   *    ?a=proxy&p=<path>    forward a call as the user (header X-MT5-Token)
 *
 * The admin key lives ONLY here. Never put it in the app or in public files.
 */

// ====== CONFIG (edit mt5_config.php, not this file) ======
$CFG = require __DIR__ . '/mt5_config.php';
define('GATEWAY_URL', rtrim((string) $CFG['gateway_url'], '/'));
define('ADMIN_KEY', (string) $CFG['admin_key']);
define('ALLOWED_ORIGINS', (array) $CFG['allowed_origins']);

// Gateway paths a user token may reach (everything else is refused)
const PROXY_PATH_REGEX = '#^(account|positions|history|order|modify|close|close_all|me|quote/[A-Za-z0-9._+\#-]{1,24}|ticks/[A-Za-z0-9._+\#-]{1,24})$#';

// ====== CORS ======
function origin_allowed(string $origin): bool {
    foreach (ALLOWED_ORIGINS as $o) {
        if ($o === $origin) return true;
        if (strpos($o, '*') !== false) {   // wildcard like https://*.lovable.app
            $re = '#^' . str_replace('\\*', '[a-z0-9-]+', preg_quote($o, '#')) . '$#i';
            if (preg_match($re, $origin)) return true;
        }
    }
    return false;
}
$origin = $_SERVER['HTTP_ORIGIN'] ?? '';
if ($origin && origin_allowed($origin)) {
    header("Access-Control-Allow-Origin: $origin");
    header('Vary: Origin');
}
header('Access-Control-Allow-Methods: GET, POST, DELETE, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type, X-MT5-Token');
header('Access-Control-Expose-Headers: X-MT5-Proxy-Request-ID');
header('Content-Type: application/json');
if (($_SERVER['REQUEST_METHOD'] ?? '') === 'OPTIONS') { http_response_code(204); exit; }

// ====== helpers ======
function out($data, int $status = 200): void {
    http_response_code($status);
    echo is_string($data) ? $data : json_encode($data);
    exit;
}

/** Call the gateway. Returns [httpStatus, body]. */
function gw(string $method, string $path, array $headers = [], ?string $body = null, int $timeout = 60): array {
    $upstreamUrl = rtrim(GATEWAY_URL, '/') . $path;
    $upstreamHeaders = [];
    $ch = curl_init($upstreamUrl);
    curl_setopt_array($ch, [
        CURLOPT_CUSTOMREQUEST  => $method,
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_TIMEOUT        => $timeout,
        CURLOPT_CONNECTTIMEOUT => 10,
        CURLOPT_HTTPHEADER     => $headers,
        CURLOPT_HEADERFUNCTION => static function ($handle, string $line) use (&$upstreamHeaders): int {
            $length = strlen($line);
            if (preg_match('/^(server|via|cf-ray|x-request-id|request-id):\s*(.{1,256})$/i', trim($line), $match)) {
                $value = preg_replace('/[^A-Za-z0-9 .,:_\/-]/', '', trim($match[2]));
                if ($value !== '') $upstreamHeaders[strtolower($match[1])] = $value;
            }
            return $length;
        },
    ]);
    if ($body !== null) curl_setopt($ch, CURLOPT_POSTFIELDS, $body);
    $resp = curl_exec($ch);
    $st = (int) curl_getinfo($ch, CURLINFO_HTTP_CODE);
    $err = curl_error($ch);
    $info = curl_getinfo($ch);
    if ($st === 505) {
        $requestId = bin2hex(random_bytes(8));
        header('X-MT5-Proxy-Request-ID: ' . $requestId);
        $portalTrace = (string) ($_SERVER['HTTP_CF_RAY'] ?? '');
        if (!preg_match('/^[A-Za-z0-9-]{1,128}$/', $portalTrace)) $portalTrace = '';
        $traceHeaders = array_intersect_key($upstreamHeaders, array_flip(['server', 'via', 'cf-ray', 'x-request-id', 'request-id']));
        error_log('[mt5-proxy] upstream HTTP 505 ' . json_encode([
            'request_id' => $requestId,
            'portal_cf_ray' => $portalTrace,
            'method' => $method,
            'upstream_host' => (string) parse_url($upstreamUrl, PHP_URL_HOST),
            'upstream_path' => (string) parse_url($upstreamUrl, PHP_URL_PATH),
            'status' => $st,
            'remote_ip' => (string) ($info['primary_ip'] ?? ''),
            'http_version' => (int) ($info['http_version'] ?? 0),
            'response_trace_headers' => $traceHeaders,
        ], JSON_UNESCAPED_SLASHES));
    }
    curl_close($ch);
    if ($resp === false || $st === 0) return [502, json_encode(['detail' => 'Trading server unreachable. Try again shortly.'])];
    return [$st, $resp];
}

$action = $_GET['a'] ?? '';

// ====== HEALTH: connectivity + admin key test (safe to open in a browser, shows no secrets) ======
if ($action === 'health') {
    [$st, $raw] = gw('GET', '/admin/accounts', ['X-Admin-Key: ' . ADMIN_KEY], null, 15);
    $d = json_decode($raw, true);
    out([
        'portal'              => 'ok',
        'gateway_http_status' => $st,
        'gateway_reachable'   => ($st !== 502),
        'admin_key_ok'        => ($st === 200),
        'linked_accounts'     => ($st === 200 && is_array($d)) ? count($d) : null,
        'detail'              => ($st !== 200 && is_array($d)) ? ($d['detail'] ?? null) : null,
    ], 200);
}

// ====== LINK: create the user's private terminal ======
if ($action === 'link' && ($_SERVER['REQUEST_METHOD'] ?? '') === 'POST') {
    @set_time_limit(240);   // first login can take a while (host must allow this)
    $b = json_decode(file_get_contents('php://input'), true) ?: [];
    $login    = (int) ($b['login'] ?? 0);
    $password = (string) ($b['password'] ?? '');
    $server   = trim((string) ($b['server'] ?? ''));
    $email    = strtolower(trim((string) ($b['email'] ?? '')));
    $adminId  = trim((string) ($b['adminId'] ?? ''));

    if ($login <= 0 || $password === '' || $server === '' || $email === '' || $adminId === '') {
        out(['detail' => 'Missing login, password, server or user details.'], 400);
    }
    // Linking is free. Email/adminId identify the request only; no subscription lookup.
    // They are client supplied, so they must never authorize account replacement.

    $adminHdr = ['X-Admin-Key: ' . ADMIN_KEY, 'Content-Type: application/json'];
    $payload  = json_encode(['login' => $login, 'password' => $password, 'server' => $server, 'label' => $email]);

    [$st, $raw] = gw('POST', '/admin/accounts', $adminHdr, $payload, 220);

    // A duplicate is a recovery case, never permission to replace a saved account.
    if ($st === 409) {
        out([
            'code' => 'ACCOUNT_ALREADY_REGISTERED',
            'detail' => 'This MT5 account is already registered. Restore the saved account or use reconnect with its existing client token. No account, owner or token was changed.',
        ], 409);
    }
    out($raw, $st);   // success => { account_id, token, account }
}

// ====== RECONNECT: restart the token's existing terminal, never create or replace it ======
if ($action === 'reconnect') {
    if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') out(['detail' => 'Method not allowed'], 405);
    $token = trim($_SERVER['HTTP_X_MT5_TOKEN'] ?? '');
    if ($token === '') out(['detail' => 'Missing token'], 401);
    $rawBody = file_get_contents('php://input');
    $b = json_decode($rawBody, true);
    $password = is_array($b) ? ($b['password'] ?? '') : '';
    if (!is_string($password) || $password === '' || strlen($password) > 256) {
        out(['detail' => 'Broker password is required.'], 400);
    }
    @set_time_limit(240);
    [$st, $raw] = gw('POST', '/reconnect', ['Authorization: Bearer ' . $token, 'Content-Type: application/json'], json_encode(['password' => $password]), 220);
    out($raw, $st);
}

// ====== PROXY: forward a call as the user ======
if ($action === 'proxy') {
    $token = trim($_SERVER['HTTP_X_MT5_TOKEN'] ?? '');
    $path  = (string) ($_GET['p'] ?? '');
    if ($token === '') out(['detail' => 'Missing token'], 401);
    if (!preg_match(PROXY_PATH_REGEX, $path)) out(['detail' => 'Unknown endpoint'], 404);

    $method = $_SERVER['REQUEST_METHOD'];
    if ($path === 'me') {
        if ($method !== 'DELETE') out(['detail' => 'Method not allowed'], 405);
        $gwPath = '/me';
    } else {
        if (!in_array($method, ['GET', 'POST'], true)) out(['detail' => 'Method not allowed'], 405);
        $q = $_GET; unset($q['a'], $q['p']);            // forward things like ?days=7
        $gwPath = '/api/' . $path . ($q ? '?' . http_build_query($q) : '');
    }

    $hdr = ['Authorization: Bearer ' . $token];
    $body = null;
    if ($method === 'POST') { $hdr[] = 'Content-Type: application/json'; $body = file_get_contents('php://input'); }

    [$st, $raw] = gw($method, $gwPath, $hdr, $body, 45);
    out($raw, $st);
}

// Opening the bare URL (no ?a=...) just confirms the file is installed
if ($action === '') out(['portal' => 'ok', 'hint' => 'Use ?a=health to test the gateway connection.'], 200);

out(['detail' => 'Not found'], 404);