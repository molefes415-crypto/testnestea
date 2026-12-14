<?php
// Silent MT5 session issue during the existing licence login.
// One permanent client_uuid per verified email; each licence links to exactly one client.
// A licence links only after a one-time email code proves the customer owns that email.
// Device ID is recorded for audit only, never used for identity.
require_once __DIR__ . '/common.php';
mt5_method('POST');

function licence_row(mysqli $db, string $key): array {
    if ($key === '' || strlen($key) > 128) mt5_json(400, ['success'=>false,'message'=>'Licence key is required.']);
    $stmt = $db->prepare("SELECT id FROM licence_keys WHERE licence_key=?
        AND status <> 'revoked' AND (expires_at IS NULL OR expires_at > NOW()) LIMIT 1");
    $stmt->bind_param('s', $key);
    $stmt->execute();
    $row = $stmt->get_result()->fetch_assoc();
    $stmt->close();
    if (!$row) mt5_json(403, ['success'=>false,'code'=>'LICENCE_INVALID','message'=>'Licence is not active.']);
    return $row;
}

function linked_uuid(mysqli $db, int $licenceId): ?string {
    $stmt = $db->prepare("SELECT client_uuid FROM mt5_licence_links WHERE licence_id=? LIMIT 1");
    $stmt->bind_param('i', $licenceId);
    $stmt->execute();
    $row = $stmt->get_result()->fetch_assoc();
    $stmt->close();
    return $row ? (string)$row['client_uuid'] : null;
}

function uuid4(): string {
    $b = random_bytes(16);
    $b[6] = chr((ord($b[6]) & 0x0f) | 0x40);
    $b[8] = chr((ord($b[8]) & 0x3f) | 0x80);
    return vsprintf('%s%s-%s-%s-%s-%s%s%s', str_split(bin2hex($b), 4));
}

try {
    $db = mt5_db();
    $in = mt5_body();
    $action = (string)($in['action'] ?? '');
    $lic = licence_row($db, trim((string)($in['licenceKey'] ?? '')));
    $licenceId = (int)$lic['id'];
    $deviceId = mt5_device_id($in);

    if ($action === 'session') {
        $uuid = linked_uuid($db, $licenceId);
        if ($uuid === null) mt5_json(409, ['success'=>false,'code'=>'EMAIL_VERIFICATION_REQUIRED',
            'message'=>'Confirm your email once to link this licence.']);
        mt5_json(200, ['success'=>true,'session'=>mt5_issue_session($db, $uuid, $licenceId, $deviceId)]);
    }

    $email = strtolower(trim((string)($in['email'] ?? '')));
    if (!filter_var($email, FILTER_VALIDATE_EMAIL) || strlen($email) > 254) {
        mt5_json(400, ['success'=>false,'message'=>'A valid email is required.']);
    }

    if ($action === 'request_code') {
        $stmt = $db->prepare("SELECT id FROM mt5_email_codes WHERE licence_id=?
            AND created_at > DATE_SUB(NOW(), INTERVAL 60 SECOND) LIMIT 1");
        $stmt->bind_param('i', $licenceId);
        $stmt->execute();
        $recent = $stmt->get_result()->fetch_assoc();
        $stmt->close();
        if ($recent) mt5_json(429, ['success'=>false,'message'=>'Please wait a minute before requesting another code.']);

        $code = str_pad((string)random_int(0, 999999), 6, '0', STR_PAD_LEFT);
        $hash = hash('sha256', $licenceId . '|' . $email . '|' . $code);
        $stmt = $db->prepare("INSERT INTO mt5_email_codes (licence_id,email,code_hash,expires_at)
            VALUES (?,?,?,DATE_ADD(NOW(), INTERVAL 10 MINUTE))");
        $stmt->bind_param('iss', $licenceId, $email, $hash);
        $stmt->execute();
        $stmt->close();
        $from = mt5_cfg()['mail_from'] ?? 'no-reply@tradenestea.com';
        $sent = mail($email, 'Your TradeNest EA confirmation code',
            "Your confirmation code is $code. It expires in 10 minutes.", 'From: ' . $from);
        if (!$sent) mt5_json(502, ['success'=>false,'message'=>'Could not send the confirmation email.']);
        mt5_json(200, ['success'=>true,'message'=>'Confirmation code sent.']);
    }

    if ($action === 'verify_code') {
        $code = (string)($in['code'] ?? '');
        if (!preg_match('/^\d{6}$/', $code)) mt5_json(400, ['success'=>false,'message'=>'Enter the 6-digit code.']);
        $db->begin_transaction();
        $stmt = $db->prepare("SELECT id,code_hash,attempts FROM mt5_email_codes WHERE licence_id=? AND email=?
            AND used_at IS NULL AND expires_at > NOW() ORDER BY id DESC LIMIT 1 FOR UPDATE");
        $stmt->bind_param('is', $licenceId, $email);
        $stmt->execute();
        $row = $stmt->get_result()->fetch_assoc();
        $stmt->close();
        if (!$row || (int)$row['attempts'] >= 5) { $db->rollback(); mt5_json(403, ['success'=>false,'message'=>'Code expired. Request a new one.']); }
        $ok = hash_equals((string)$row['code_hash'], hash('sha256', $licenceId . '|' . $email . '|' . $code));
        $field = $ok ? 'used_at=NOW()' : 'attempts=attempts+1';
        $db->query("UPDATE mt5_email_codes SET $field WHERE id=" . (int)$row['id']);
        if (!$ok) { $db->commit(); mt5_json(403, ['success'=>false,'message'=>'Incorrect code.']); }

        // Find or create the permanent customer for this verified email.
        $stmt = $db->prepare("SELECT client_uuid FROM mt5_clients WHERE email=? LIMIT 1 FOR UPDATE");
        $stmt->bind_param('s', $email);
        $stmt->execute();
        $client = $stmt->get_result()->fetch_assoc();
        $stmt->close();
        $uuid = $client ? (string)$client['client_uuid'] : uuid4();
        if (!$client) {
            $stmt = $db->prepare("INSERT INTO mt5_clients (client_uuid,email,email_verified_at) VALUES (?,?,NOW())");
            $stmt->bind_param('ss', $uuid, $email);
            $stmt->execute();
            $stmt->close();
        }
        $existing = linked_uuid($db, $licenceId);
        if ($existing !== null && $existing !== $uuid) {
            $db->rollback();
            mt5_json(409, ['success'=>false,'code'=>'LICENCE_LINKED_ELSEWHERE',
                'message'=>'This licence is already linked to another customer. Contact your mentor.']);
        }
        if ($existing === null) {
            $stmt = $db->prepare("INSERT INTO mt5_licence_links (licence_id,client_uuid) VALUES (?,?)");
            $stmt->bind_param('is', $licenceId, $uuid);
            $stmt->execute();
            $stmt->close();
        }
        $session = mt5_issue_session($db, $uuid, $licenceId, $deviceId);
        $db->commit();
        mt5_json(200, ['success'=>true,'session'=>$session]);
    }

    mt5_json(400, ['success'=>false,'message'=>'Unknown action.']);
} catch (Throwable $e) {
    if (isset($db) && $db instanceof mysqli) { try { $db->rollback(); } catch (Throwable $ignore) {} }
    error_log('MT5 identity: ' . $e->getMessage());
    mt5_json(500, ['success'=>false,'message'=>'Could not start the MT5 session.']);
}
