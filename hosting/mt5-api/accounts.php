<?php
// Lists the customer's linked accounts (max three) for account selection. No tokens returned.
require_once __DIR__ . '/common.php';
mt5_method('GET');
try {
    $uuid = mt5_client_uuid();
    $stmt = mt5_db()->prepare("SELECT gateway_account_id AS accountId, broker_login AS login, broker_server AS server,
        account_label AS label, connection_status FROM mt5_accounts WHERE client_uuid=? AND connection_status<>'unlinked' ORDER BY created_at");
    $stmt->bind_param('s', $uuid);
    $stmt->execute();
    $rows = $stmt->get_result()->fetch_all(MYSQLI_ASSOC);
    $stmt->close();
    mt5_json(200,['success'=>true,'data'=>$rows]);
} catch (Throwable $e) {
    error_log('MT5 accounts: ' . $e->getMessage());
    mt5_json(500,['success'=>false,'message'=>'Could not list MT5 accounts.']);
}
