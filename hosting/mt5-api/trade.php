<?php
require_once __DIR__ . '/common.php';
// Trading stays disabled until read-only account and position tests pass on the live host.
mt5_json(503, ['success' => false, 'code' => 'TRADING_DISABLED',
    'message' => 'Trading through this API is not enabled yet.']);
