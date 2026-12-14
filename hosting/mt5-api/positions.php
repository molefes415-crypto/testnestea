<?php
require_once __DIR__ . '/common.php';
mt5_method('GET');
try {
    $uuid = mt5_client_uuid();
    mt5_forward_result(mt5_gateway_client($uuid, 'GET', 'positions'));
} catch (Throwable $e) {
    error_log('MT5 positions: ' . $e->getMessage());
    mt5_json(500,['success'=>false,'message'=>'Could not retrieve MT5 positions.']);
}
