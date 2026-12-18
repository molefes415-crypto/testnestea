<?php
// Expert Mobile VPS / TradeNest EA - Bridge-based MT5 API helpers.
// Requires PHP 8+, mysqli, cURL and OpenSSL.

// CORS runs before any method/auth check so browser preflight succeeds.
const MT5_ALLOWED_ORIGINS = ['https://tradnestea.app','https://www.tradnestea.app',
    'https://testnestea.lovable.app','https://id-preview--01c0a08a-e6a7-46de-8c01-1e5671a19831.lovable.app'];
(function () {
    $origin = $_SERVER['HTTP_ORIGIN'] ?? '';
    if (in_array($origin, MT5_ALLOWED_ORIGINS, true)) {
        header('Access-Control-Allow-Origin: ' . $origin);
        header('Vary: Origin');
        header('Access-Control-Allow-Methods: GET, POST, OPTIONS');
        header('Access-Control-Allow-Headers: Authorization, Content-Type, X-MT5-Account');
        header('Access-Control-Max-Age: 600');
    }
    if (strtoupper($_SERVER['REQUEST_METHOD'] ?? '') === 'OPTIONS') {
        http_response_code(204);
        exit;
    }
})();

function mt5_json(int $status, array $payload): void {
    // Cloudflare replaces an origin 502/504 with its own page, dropping this JSON and the CORS
    // headers, so the app can only report a network failure. Send 503 and keep the real reason.
    if ($status === 502 || $status === 504) {
        $payload['upstreamStatus'] = $status;
        $status = 503;
    }
    http_response_code($status);
    header('Content-Type: application/json; charset=utf-8');
    header('Cache-Control: no-store, private');
    echo json_encode($payload, JSON_UNESCAPED_SLASHES);
    exit;
}

function mt5_cfg(): array {
    static $cfg = null;
    if ($cfg !== null) return $cfg;

    $file = dirname(__DIR__) . '/mt5_config.php';
    if (!is_file($file)) throw new RuntimeException('MT5 Bridge configuration not found.');
    $cfg = require $file;

    foreach (['bridge_url', 'bridge_key', 'supabase_url', 'supabase_publishable_key',
              'mt5_token_encryption_key'] as $key) {
        if (!isset($cfg[$key]) || !is_string($cfg[$key]) || $cfg[$key] === '') {
            throw new RuntimeException('MT5 Bridge configuration is incomplete: ' . $key);
        }
    }
    if (!preg_match('/^[a-f0-9]{64}$/i', $cfg['mt5_token_encryption_key'])) {
        throw new RuntimeException('MT5 token encryption key must be 64 hexadecimal characters.');
    }
    return $cfg;
}

function mt5_db(): mysqli {
    require_once dirname(__DIR__, 2) . '/config.php';
    if (!function_exists('getDBConnection')) throw new RuntimeException('Database helper is unavailable.');
    $db = getDBConnection();
    if (!($db instanceof mysqli)) throw new RuntimeException('Database connection is not mysqli.');
    return $db;
}

function mt5_http(string $method, string $url, array $headers = [], ?array $body = null, int $timeout = 45): array {
    $ch = curl_init($url);
    $headers[] = 'Accept: application/json';
    if ($body !== null) $headers[] = 'Content-Type: application/json';
    curl_setopt_array($ch, [
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_CUSTOMREQUEST => strtoupper($method),
        CURLOPT_HTTPHEADER => $headers,
        CURLOPT_CONNECTTIMEOUT => 10,
        CURLOPT_TIMEOUT => $timeout,
        CURLOPT_SSL_VERIFYPEER => true,
        CURLOPT_SSL_VERIFYHOST => 2,
    ]);
    if ($body !== null) {
        $json = json_encode($body, JSON_UNESCAPED_SLASHES);
        if ($json === false) throw new RuntimeException('Could not encode request.');
        curl_setopt($ch, CURLOPT_POSTFIELDS, $json);
    }
    $raw = curl_exec($ch);
    $err = curl_error($ch);
    $status = (int)curl_getinfo($ch, CURLINFO_HTTP_CODE);
    curl_close($ch);
    if ($raw === false) throw new RuntimeException('Remote service connection failed: ' . $err);
    $data = json_decode($raw, true);
    if (!is_array($data)) $data = ['message' => 'Remote service returned a non-JSON response.'];
    return ['status' => $status, 'data' => $data];
}

function mt5_bridge(string $method, string $path, ?array $body = null, ?string $token = null, int $timeout = 45): array {
    $cfg = mt5_cfg();
    $url = rtrim($cfg['bridge_url'], '/') . '/' . ltrim($path, '/');
    $headers = ['X-Bridge-Key: ' . $cfg['bridge_key']];
    if ($token !== null && $token !== '') $headers[] = 'Authorization: Bearer ' . $token;
    return mt5_http($method, $url, $headers, $body, $timeout);
}

// Compatibility alias for older endpoint files. New code should use mt5_bridge().
function mt5_gateway_request(string $method, string $path, ?array $body = null, ?string $token = null): array {
    return mt5_bridge($method, $path, $body, $token);
}

// Legacy-call compatibility for remaining endpoints. Admin Gateway calls are
// deliberately blocked: the new PHP integration must not expose/use X-Admin-Key.
function mt5_gateway(string $method, string $path, ?array $body = null,
                     ?string $clientToken = null, bool $admin = false): array {
    if ($admin) {
        throw new RuntimeException('Direct Gateway administrator calls are disabled; use an approved Bridge operation.');
    }
    $cleanPath = ltrim($path, '/');
    if (strpos($cleanPath, 'api/') === 0) $cleanPath = substr($cleanPath, 4);
    return mt5_bridge($method, 'api/' . $cleanPath, $body, $clientToken);
}

function mt5_encrypt(string $plain): string {
    $key = hex2bin(mt5_cfg()['mt5_token_encryption_key']);
    if ($key === false || strlen($key) !== 32) throw new RuntimeException('Invalid encryption key.');
    $iv = random_bytes(12);
    $tag = '';
    $cipher = openssl_encrypt($plain, 'aes-256-gcm', $key, OPENSSL_RAW_DATA, $iv, $tag);
    if ($cipher === false) throw new RuntimeException('Token encryption failed.');
    return base64_encode($iv . $tag . $cipher);
}

function mt5_decrypt(string $stored): string {
    $raw = base64_decode($stored, true);
    if ($raw === false || strlen($raw) < 29) throw new RuntimeException('Stored token is invalid.');
    $key = hex2bin(mt5_cfg()['mt5_token_encryption_key']);
    if ($key === false || strlen($key) !== 32) throw new RuntimeException('Invalid encryption key.');
    $plain = openssl_decrypt(substr($raw, 28), 'aes-256-gcm', $key, OPENSSL_RAW_DATA,
                             substr($raw, 0, 12), substr($raw, 12, 16));
    if ($plain === false) throw new RuntimeException('Token decryption failed.');
    return $plain;
}

function mt5_header(string $name): string {
    $key = 'HTTP_' . strtoupper(str_replace('-', '_', $name));
    $value = $_SERVER[$key] ?? '';
    if ($value === '' && function_exists('getallheaders')) {
        $headers = getallheaders();
        $value = $headers[$name] ?? $headers[strtolower($name)] ?? '';
    }
    return trim((string)$value);
}

function mt5_bearer(): string {
    $h = mt5_header('Authorization');
    if (!preg_match('/^Bearer\s+([A-Za-z0-9._~-]{32,})$/i', $h, $m)) {
        mt5_json(401, ['success' => false, 'message' => 'A valid MT5 session is required.']);
    }
    return $m[1];
}

function mt5_supabase_user(): array {
    $h = mt5_header('Authorization');
    if (!preg_match('/^Bearer\s+([A-Za-z0-9._~-]+)$/i', $h, $m)) {
        mt5_json(401, ['success' => false, 'message' => 'Supabase access token is required.']);
    }
    $cfg = mt5_cfg();
    $url = rtrim($cfg['supabase_url'], '/') . '/auth/v1/user';
    $r = mt5_http('GET', $url, [
        'apikey: ' . $cfg['supabase_publishable_key'],
        'Authorization: Bearer ' . $m[1]
    ]);
    if ($r['status'] !== 200 || empty($r['data']['id']) || empty($r['data']['email'])) {
        mt5_json(401, ['success' => false, 'message' => 'Supabase authentication failed. Please sign in again.']);
    }
    return ['id' => (string)$r['data']['id'], 'email' => strtolower(trim((string)$r['data']['email']))];
}

// The session is valid only while its licence is still active and linked.
function mt5_client_uuid(): string {
    $hash = hash('sha256', mt5_bearer());
    $db = mt5_db();
    $stmt = $db->prepare("SELECT s.client_uuid FROM mt5_sessions s
        JOIN mt5_licence_links l ON l.licence_id = s.licence_id AND l.client_uuid = s.client_uuid
        JOIN licence_keys k ON k.id = s.licence_id
        WHERE s.session_hash=? AND s.revoked_at IS NULL AND s.expires_at > NOW()
          AND k.status <> 'revoked' AND (k.expires_at IS NULL OR k.expires_at > NOW()) LIMIT 1");
    $stmt->bind_param('s', $hash);
    $stmt->execute();
    $row = $stmt->get_result()->fetch_assoc();
    $stmt->close();
    if (!$row) mt5_json(401, ['success' => false, 'message' => 'Session expired. Please sign in again.']);
    return (string)$row['client_uuid'];
}

// Device ID: tracking and audit only. Never identity, ownership, licence locking or revocation.
function mt5_device_id(array $in): ?string {
    $d = trim((string)($in['deviceId'] ?? $in['device_id'] ?? ''));
    return ($d !== '' && strlen($d) <= 255 && preg_match('/^[A-Za-z0-9._:-]+$/', $d)) ? $d : null;
}

function mt5_issue_session(mysqli $db, string $uuid, int $licenceId, ?string $deviceId = null): array {
    $token = bin2hex(random_bytes(32));
    $hash = hash('sha256', $token);
    $stmt = $db->prepare("SELECT 1 FROM mt5_login_audit WHERE client_uuid=? AND device_id<=>? LIMIT 1");
    $stmt->bind_param('ss', $uuid, $deviceId);
    $stmt->execute();
    $newDevice = $stmt->get_result()->fetch_assoc() ? 0 : 1;
    $stmt->close();
    $stmt = $db->prepare("INSERT INTO mt5_login_audit (client_uuid,licence_id,device_id,new_device) VALUES (?,?,?,?)");
    $stmt->bind_param('sisi', $uuid, $licenceId, $deviceId, $newDevice);
    $stmt->execute();
    $stmt->close();
    $stmt = $db->prepare("INSERT INTO mt5_sessions (client_uuid,session_hash,licence_id,device_id,expires_at)
        VALUES (?,?,?,?,DATE_ADD(NOW(), INTERVAL 30 DAY))");
    $stmt->bind_param('ssis', $uuid, $hash, $licenceId, $deviceId);
    $stmt->execute();
    $stmt->close();
    return ['token' => $token, 'expiresInSeconds' => 2592000];
}

// Selected account: X-MT5-Account header (gateway account id), always owner-checked.
function mt5_selected_account_id(): string {
    $id = mt5_header('X-MT5-Account');
    if ($id === '' || strlen($id) > 128 || !preg_match('/^[A-Za-z0-9._:-]+$/', $id)) {
        mt5_json(400, ['success' => false, 'message' => 'Select an MT5 account (X-MT5-Account).']);
    }
    return $id;
}

function mt5_account_for(string $uuid, ?string $accountId = null): array {
    $accountId = $accountId ?? mt5_selected_account_id();
    $db = mt5_db();
    $stmt = $db->prepare("SELECT gateway_account_id,gateway_token_enc,broker_login,broker_server,
        account_label,connection_status,auto_trading,mentor_signals_enabled,scanner_enabled
        FROM mt5_accounts WHERE client_uuid=? AND gateway_account_id=? AND connection_status<>'unlinked' LIMIT 1");
    $stmt->bind_param('ss', $uuid, $accountId);
    $stmt->execute();
    $row = $stmt->get_result()->fetch_assoc();
    $stmt->close();
    if (!$row) mt5_json(404, ['success' => false, 'message' => 'That MT5 account is not linked to you.']);
    $row['gateway_token'] = mt5_decrypt((string)$row['gateway_token_enc']);
    return $row;
}

function mt5_gateway_client(string $uuid, string $method, string $path, ?array $body = null): array {
    $account = mt5_account_for($uuid);
    $r = mt5_bridge($method, 'api/' . ltrim($path, '/'), $body, $account['gateway_token']);
    if ($r['status'] === 401) {
        mt5_json(502, ['success' => false, 'message' => 'Bridge rejected the saved MT5 token. Contact support.']);
    }
    return $r;
}

// True only when the Bridge account read reports exactly this login and server.
function mt5_verify_broker_identity(string $token, int $login, string $server): bool {
    $r = mt5_bridge('GET', 'api/account', null, $token);
    if ($r['status'] < 200 || $r['status'] >= 300) return false;
    $d = $r['data']['data'] ?? $r['data'];
    $gotLogin = filter_var($d['login'] ?? null, FILTER_VALIDATE_INT);
    $gotServer = strtolower(trim((string)($d['server'] ?? '')));
    if (array_key_exists('connected', $d) && $d['connected'] === false) return false;
    return $gotLogin === $login && $gotServer !== '' && $gotServer === strtolower(trim($server));
}

function mt5_body(): array {
    $raw = file_get_contents('php://input');
    $data = json_decode($raw ?: '{}', true);
    if (!is_array($data)) mt5_json(400, ['success' => false, 'message' => 'Request body must be valid JSON.']);
    return $data;
}

function mt5_method(string $expected): void {
    if (strtoupper($_SERVER['REQUEST_METHOD'] ?? '') !== strtoupper($expected)) {
        header('Allow: ' . strtoupper($expected));
        mt5_json(405, ['success' => false, 'message' => 'Method not allowed.']);
    }
}

// Bridge errors arrive as FastAPI {"detail": ...}; never echo more than a short plain reason.
function mt5_reason(array $r, string $fallback): string {
    $d = is_array($r['data'] ?? null) ? $r['data'] : [];
    $detail = $d['detail'] ?? null;
    $text = $d['message'] ?? (is_string($detail) ? $detail : (is_array($detail) ? ($detail['message'] ?? $detail['comment'] ?? null) : null));
    return is_string($text) && trim($text) !== '' ? substr(trim($text), 0, 300) : $fallback;
}

function mt5_forward_result(array $r): void {
    mt5_json($r['status'] >= 100 && $r['status'] <= 599 ? $r['status'] : 502,
        ['success' => $r['status'] >= 200 && $r['status'] < 300, 'data' => $r['data']]);
}
