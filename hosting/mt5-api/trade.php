<?php
// Trading for the selected, owned account. Forwards one order/modify/close/close_all
// request unchanged to the Bridge; never retries, never alters stop loss or take profit.
require_once __DIR__ . '/common.php';
mt5_method('POST');
try {
    $uuid = mt5_client_uuid();
    $in = mt5_body();
    $action = (string)($in['action'] ?? '');
    if (!in_array($action, ['order', 'modify', 'close', 'close_all'], true)) {
        mt5_json(400, ['success' => false, 'message' => 'action must be order, modify, close or close_all.']);
    }
    unset($in['action']);
    if ($action === 'order') {
        $symbol = (string)($in['symbol'] ?? '');
        $side = (string)($in['side'] ?? '');
        if ($symbol === '' || strlen($symbol) > 64 || !preg_match('/^[A-Za-z0-9._-]+$/', $symbol)
            || !in_array($side, ['buy', 'sell'], true) || !is_numeric($in['volume'] ?? null) || (float)$in['volume'] <= 0) {
            mt5_json(400, ['success' => false, 'message' => 'A valid symbol, side and volume are required.']);
        }
    }
    if (in_array($action, ['modify', 'close'], true) && filter_var($in['ticket'] ?? null, FILTER_VALIDATE_INT) === false) {
        mt5_json(400, ['success' => false, 'message' => 'A valid ticket is required.']);
    }
    mt5_forward_result(mt5_gateway_client($uuid, 'POST', $action, $in === [] ? null : $in));
} catch (Throwable $e) {
    error_log('MT5 trade: ' . $e->getMessage());
    // The order may or may not have reached the broker; the app must not retry.
    mt5_json(500, ['success' => false, 'code' => 'TRADE_UNCONFIRMED', 'message' => 'The broker did not confirm this request. Check open positions before trying again.']);
}
