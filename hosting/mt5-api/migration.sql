-- MT5 customer identity migration. Additive and safe to run more than once.
-- Never deletes rows, never changes gateway_account_id or gateway_token_enc.
-- Uses information_schema checks so it works on MySQL and MariaDB.
-- mt5_clients already exists (client_uuid UNIQUE, email UNIQUE): not created or altered.

CREATE TABLE IF NOT EXISTS mt5_licence_links (
  licence_id BIGINT UNSIGNED NOT NULL PRIMARY KEY,
  client_uuid CHAR(36) NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY idx_links_client (client_uuid)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS mt5_email_codes (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  licence_id BIGINT UNSIGNED NOT NULL,
  email VARCHAR(254) NOT NULL,
  code_hash CHAR(64) NOT NULL,
  attempts TINYINT UNSIGNED NOT NULL DEFAULT 0,
  expires_at DATETIME NOT NULL,
  used_at DATETIME NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY idx_codes_licence (licence_id, email, id)
) ENGINE=InnoDB;

-- Device audit: tracking only, never ownership.
CREATE TABLE IF NOT EXISTS mt5_login_audit (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  client_uuid CHAR(36) NOT NULL,
  licence_id BIGINT UNSIGNED NOT NULL,
  device_id VARCHAR(255) NULL,
  new_device TINYINT(1) NOT NULL DEFAULT 0,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY idx_audit_client (client_uuid, device_id)
) ENGINE=InnoDB;

-- Holds a new Gateway token if saving the account row fails, so it is never lost.
CREATE TABLE IF NOT EXISTS mt5_connect_recovery (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  client_uuid CHAR(36) NOT NULL,
  gateway_account_id VARCHAR(128) NOT NULL,
  gateway_token_enc TEXT NOT NULL,
  broker_login BIGINT NOT NULL,
  broker_server VARCHAR(128) NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

-- mt5_sessions.licence_id (only if missing)
SET @s = IF((SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=DATABASE()
  AND TABLE_NAME='mt5_sessions' AND COLUMN_NAME='licence_id')=0,
  'ALTER TABLE mt5_sessions ADD COLUMN licence_id BIGINT UNSIGNED NULL', 'SELECT 1');
PREPARE st FROM @s; EXECUTE st; DEALLOCATE PREPARE st;

-- mt5_sessions.device_id (only if missing; same size as licence_keys.device_id)
SET @s = IF((SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=DATABASE()
  AND TABLE_NAME='mt5_sessions' AND COLUMN_NAME='device_id')=0,
  'ALTER TABLE mt5_sessions ADD COLUMN device_id VARCHAR(255) NULL', 'SELECT 1');
PREPARE st FROM @s; EXECUTE st; DEALLOCATE PREPARE st;

-- One MT5 login+server may be linked once in the whole system (only if missing).
SET @s = IF((SELECT COUNT(*) FROM information_schema.STATISTICS WHERE TABLE_SCHEMA=DATABASE()
  AND TABLE_NAME='mt5_accounts' AND INDEX_NAME='uq_mt5_login_server')=0,
  'ALTER TABLE mt5_accounts ADD UNIQUE KEY uq_mt5_login_server (broker_login, broker_server)', 'SELECT 1');
PREPARE st FROM @s; EXECUTE st; DEALLOCATE PREPARE st;
