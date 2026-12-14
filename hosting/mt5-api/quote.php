<?php
require_once __DIR__ . '/common.php';
mt5_method('GET');
try {
    $uuid = mt5_client_uuid();
    $symbol = trim((string)($_GET['symbol'] ?? ''));
    if ($symbol === '' || strlen($symbol)>64 || !preg_match('/^[A-Za-z0-9._-]+$/',$symbol)) {
        mt5_json(400,['success'=>false,'message'=>'A valid symbol query parameter is required.']);
    }
    mt5_forward_result(mt5_gateway_client($uuid, 'GET', 'quote/' . rawurlencode($symbol)));
} catch (Throwable $e) {
    error_log('MT5 quote: ' . $e->getMessage());
    mt5_json(500,['success'=>false,'message'=>'Could not retrieve quote.']);
}
