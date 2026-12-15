<?php
// Unlink one selected account from this app only. Gateway account, token and terminal are untouched.
require_once __DIR__ . '/common.php';
mt5_method('POST');
try {
    $uuid = mt5_client_uuid();
    $accountId = trim((string)(mt5_body()['accountId'] ?? ''));
    if ($accountId === '') mt5_json(400,['success'=>false,'message'=>'accountId is required.']);
    $db = mt5_db();
    // Mark unlinked; the row keeps the only saved token so the account can be restored later.
    $stmt = $db->prepare("UPDATE mt5_accounts SET connection_status='unlinked',updated_at=NOW()
        WHERE client_uuid=? AND gateway_account_id=? AND connection_status<>'unlinked'");
    $stmt->bind_param('ss', $uuid, $accountId);
    $stmt->execute();
    $removed = $stmt->affected_rows;
    $stmt->close();
    mt5_json(200,['success'=>true,'unlinked'=>$removed>0]);
} catch (Throwable $e) {
    error_log('MT5 disconnect: ' . $e->getMessage());
    mt5_json(500,['success'=>false,'message'=>'Could not unlink MT5 account.']);
}
