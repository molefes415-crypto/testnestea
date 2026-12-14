<?php
require_once __DIR__ . '/common.php';
mt5_method('POST');
try {
    $token = mt5_bearer();
    $uuid = mt5_client_uuid();
    $hash = hash('sha256', $token);
    $db = mt5_db();
    $stmt = $db->prepare("UPDATE mt5_sessions SET revoked_at=NOW()
        WHERE client_uuid=? AND session_hash=? AND revoked_at IS NULL");
    $stmt->bind_param('ss', $uuid, $hash);
    $stmt->execute();
    $affected = $stmt->affected_rows;
    $stmt->close();
    mt5_json(200,['success'=>true,'message'=>'App session logged out. MT5 account was not deleted.','revoked'=>$affected>0]);
} catch (Throwable $e) {
    error_log('MT5 revoke session: ' . $e->getMessage());
    mt5_json(500,['success'=>false,'message'=>'Could not log out.']);
}
