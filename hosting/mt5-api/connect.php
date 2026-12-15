<?php
// New accounts only, at most three per customer across all mentors and licences.
require_once __DIR__ . '/common.php';
mt5_method('POST');
// Terminal login can take minutes; finish and save even if the caller disconnects.
ignore_user_abort(true);
@set_time_limit(240);
const MT5_MAX_ACCOUNTS = 3;

try {
    $uuid = mt5_client_uuid();
    $in = mt5_body();
    $login = filter_var($in['login'] ?? null, FILTER_VALIDATE_INT);
    $password = (string)($in['password'] ?? '');
    $server = trim((string)($in['server'] ?? ''));
    $label = trim((string)($in['label'] ?? ''));
    if (!$login || $login < 1 || $password === '' || $server === '') {
        mt5_json(400, ['success'=>false, 'message'=>'MT5 login, password and broker server are required.']);
    }
    if (strlen($password)>256 || strlen($server)>128 || strlen($label)>100) {
        mt5_json(400, ['success'=>false, 'message'=>'One or more fields are too long.']);
    }

    $db = mt5_db();
    $db->begin_transaction();
    // Lock the customer row so simultaneous connects are counted one at a time.
    $stmt = $db->prepare("SELECT client_uuid FROM mt5_clients WHERE client_uuid=? FOR UPDATE");
    $stmt->bind_param('s', $uuid);
    $stmt->execute();
    $locked = $stmt->get_result()->fetch_assoc();
    $stmt->close();
    if (!$locked) { $db->rollback(); mt5_json(403, ['success'=>false,'message'=>'Customer record not found.']); }

    $stmt = $db->prepare("SELECT client_uuid, gateway_account_id, connection_status FROM mt5_accounts WHERE broker_login=? AND broker_server=? LIMIT 1");
    $stmt->bind_param('is', $login, $server);
    $stmt->execute();
    $dup = $stmt->get_result()->fetch_assoc();
    $stmt->close();
    $countSql = "SELECT COUNT(*) AS n FROM mt5_accounts WHERE client_uuid=? AND connection_status<>'unlinked'";
    if ($dup && (string)$dup['client_uuid'] === $uuid && $dup['connection_status'] === 'unlinked') {
        // Restore a previously unlinked account with its saved token; never replaced.
        $stmt = $db->prepare($countSql);
        $stmt->bind_param('s', $uuid);
        $stmt->execute();
        $n = (int)$stmt->get_result()->fetch_assoc()['n'];
        $stmt->close();
        if ($n >= MT5_MAX_ACCOUNTS) { $db->rollback(); mt5_json(409, ['success'=>false,'code'=>'ACCOUNT_LIMIT','message'=>'You can link up to three MT5 accounts.']); }
        $gid = (string)$dup['gateway_account_id'];
        $stmt = $db->prepare("UPDATE mt5_accounts SET connection_status='disconnected',updated_at=NOW() WHERE client_uuid=? AND gateway_account_id=?");
        $stmt->bind_param('ss', $uuid, $gid);
        $stmt->execute();
        $stmt->close();
        $db->commit();
        mt5_json(409, ['success'=>false,'code'=>'ACCOUNT_ALREADY_REGISTERED','recovery'=>'reconnect','accountId'=>$gid,
            'message'=>'This account was restored. Reconnect it with your MT5 password.']);
    }
    if ($dup) {
        $db->rollback();
        $mine = (string)$dup['client_uuid'] === $uuid;
        mt5_json(409, ['success'=>false, 'code'=>'ACCOUNT_ALREADY_REGISTERED',
            'recovery'=> $mine ? 'reconnect' : 'contact_support',
            'accountId'=> $mine ? (string)$dup['gateway_account_id'] : null,
            'message'=> $mine ? 'This account is already linked. Reconnect it instead.'
                              : 'This MT5 account is linked to another customer.']);
    }

    $stmt = $db->prepare($countSql);
    $stmt->bind_param('s', $uuid);
    $stmt->execute();
    $count = (int)$stmt->get_result()->fetch_assoc()['n'];
    $stmt->close();
    if ($count >= MT5_MAX_ACCOUNTS) {
        $db->rollback();
        mt5_json(409, ['success'=>false,'code'=>'ACCOUNT_LIMIT','message'=>'You can link up to three MT5 accounts.']);
    }

    $r = mt5_bridge('POST', 'connect', ['login'=>(int)$login,'password'=>$password,'server'=>$server,'label'=>$label ?: null], null, 190);
    if ($r['status'] === 409) {
        $db->rollback();
        mt5_json(409, ['success'=>false,'code'=>'ACCOUNT_ALREADY_REGISTERED','recovery'=>'contact_support',
            'message'=>'The gateway already has this account. It was not replaced.']);
    }
    if ($r['status'] < 200 || $r['status'] >= 300 || empty($r['data']['accountId']) || empty($r['data']['token'])) {
        $db->rollback();
        error_log('MT5 Bridge connect failed: HTTP ' . $r['status']);
        mt5_json(502, ['success'=>false,'message'=>(string)($r['data']['message'] ?? 'Bridge could not connect this MT5 account.')]);
    }

    $gatewayId = (string)$r['data']['accountId'];
    $token = (string)$r['data']['token'];
    $status = mt5_verify_broker_identity($token, (int)$login, $server) ? 'connected' : 'unverified';
    $encrypted = mt5_encrypt($token);
    $labelValue = $label ?: null;
    $stmt = $db->prepare("INSERT INTO mt5_accounts
        (client_uuid,gateway_account_id,gateway_token_enc,broker_login,broker_server,account_label,connection_status)
        VALUES (?,?,?,?,?,?,?)");
    $stmt->bind_param('sssisss', $uuid, $gatewayId, $encrypted, $login, $server, $labelValue, $status);
    try {
        $stmt->execute();
        $stmt->close();
        $db->commit();
    } catch (Throwable $saveError) {
        try { $db->rollback(); } catch (Throwable $ignore) {}
        // Keep the new Gateway token so support can link it; it is never discarded.
        $rec = $db->prepare("INSERT INTO mt5_connect_recovery
            (client_uuid,gateway_account_id,gateway_token_enc,broker_login,broker_server) VALUES (?,?,?,?,?)");
        $rec->bind_param('sssis', $uuid, $gatewayId, $encrypted, $login, $server);
        $rec->execute();
        $rec->close();
        error_log('MT5 connect save failed, kept in mt5_connect_recovery: ' . $saveError->getMessage());
        mt5_json(500, ['success'=>false,'code'=>'SAVED_FOR_SUPPORT',
            'message'=>'The account was created but could not be linked. Support can finish it; do not connect again.']);
    }

    mt5_json(201, ['success'=>true,'account'=>['accountId'=>$gatewayId,'login'=>(int)$login,'server'=>$server,
        'label'=>$labelValue,'connection_status'=>$status]]);
} catch (Throwable $e) {
    if (isset($db) && $db instanceof mysqli) { try { $db->rollback(); } catch (Throwable $ignore) {} }
    error_log('MT5 connect: ' . $e->getMessage());
    mt5_json(500, ['success'=>false,'message'=>'Could not save MT5 connection. Check server logs.']);
}
