<?php
// Reconnect one selected, owned account with its stored token. Never creates or rotates tokens.
require_once __DIR__ . '/common.php';
mt5_method('POST');
// Terminal login can take minutes; finish and save even if the caller disconnects.
ignore_user_abort(true);
@set_time_limit(300);
try {
    $uuid = mt5_client_uuid();
    $in = mt5_body();
    $password = (string)($in['password'] ?? '');
    $accountId = trim((string)($in['accountId'] ?? ''));
    if ($password === '' || strlen($password)>256) mt5_json(400,['success'=>false,'message'=>'MT5 password is required.']);
    if ($accountId === '') mt5_json(400,['success'=>false,'message'=>'accountId is required.']);

    $account = mt5_account_for($uuid, $accountId);
    $r = mt5_bridge('POST', 'reconnect', ['accountId'=>(string)$account['gateway_account_id'],
        'password'=>$password, 'token'=>(string)$account['gateway_token']], null, 250);
    if ($r['status'] < 200 || $r['status'] >= 300) {
        $code = in_array($r['status'], [401, 403], true) ? 502 : ($r['status'] >= 400 && $r['status'] < 600 ? $r['status'] : 502);
        mt5_json($code, ['success'=>false,'code'=>'BRIDGE_REJECTED','bridgeStatus'=>$r['status'],'message'=>(string)($r['data']['message'] ?? 'MT5 account could not be reconnected.')]);
    }
    $verified = mt5_verify_broker_identity((string)$account['gateway_token'],
        (int)$account['broker_login'], (string)$account['broker_server']);
    $status = $verified ? 'connected' : 'unverified';
    $db = mt5_db();
    $stmt = $db->prepare("UPDATE mt5_accounts SET connection_status=?,updated_at=NOW() WHERE client_uuid=? AND gateway_account_id=?");
    $stmt->bind_param('sss', $status, $uuid, $accountId);
    $stmt->execute();
    $stmt->close();
    if (!$verified) mt5_json(502,['success'=>false,'code'=>'BROKER_NOT_VERIFIED',
        'message'=>'Reconnect sent, but the broker login and server could not be confirmed.']);
    mt5_json(200,['success'=>true,'account'=>['accountId'=>$accountId,'login'=>(int)$account['broker_login'],
        'server'=>(string)$account['broker_server'],'connection_status'=>$status]]);
} catch (Throwable $e) {
    error_log('MT5 reconnect: ' . $e->getMessage());
    mt5_json(500,['success'=>false,'message'=>'Reconnect failed.']);
}
