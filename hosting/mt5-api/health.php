<?php
require_once __DIR__ . '/common.php';
try {
    $r = mt5_bridge('GET', 'health');
    if ($r['status'] !== 200) mt5_json(502,['success'=>false,'message'=>'Bridge health check failed.']);
    mt5_json(200,['success'=>true,'message'=>'PHP connected to MT5 Bridge successfully.','bridge'=>$r['data']]);
} catch (Throwable $e) {
    error_log('MT5 health: ' . $e->getMessage());
    mt5_json(500,['success'=>false,'message'=>'MT5 Bridge connection test failed.']);
}
