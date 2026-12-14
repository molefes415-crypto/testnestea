<?php
require_once __DIR__ . '/common.php';
mt5_method('GET');
try {
    $uuid = mt5_client_uuid();
    $r = mt5_gateway_client($uuid, 'GET', 'account');
    mt5_forward_result($r);
} catch (Throwable $e) {
    error_log('MT5 account: ' . $e->getMessage());
    mt5_json(500,['success'=>false,'message'=>'Could not retrieve MT5 account.']);
}
