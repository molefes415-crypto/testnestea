-- Run once on the portal MySQL database. Additive only: no rows deleted, no tokens changed.
-- 0) Check first: SHOW CREATE TABLE mt5_clients; SHOW CREATE TABLE mt5_sessions;
--    If mt5_clients already exists, send its structure before running anything below.
--    If mt5_sessions already has device_id, skip that column below.
-- 1) Check first: must return no rows before step 6.
--    SELECT broker_login, broker_server, COUNT(*) FROM mt5_accounts GROUP BY 1,2 HAVING COUNT(*) > 1;

CREATE TABLE IF NOT EXISTS mt5_clients (
  client_uuid CHAR(36) NOT NULL PRIMARY KEY,
  email VARCHAR(254) NULL UNIQUE,
  email_verified_at DATETIME NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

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

-- 4) Sessions remember which licence issued them, so revoking a licence ends them.
ALTER TABLE mt5_sessions ADD COLUMN licence_id BIGINT UNSIGNED NULL,
  ADD COLUMN device_id VARCHAR(128) NULL;

-- Device audit (tracking only, never ownership).
CREATE TABLE IF NOT EXISTS mt5_login_audit (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  client_uuid CHAR(36) NOT NULL,
  licence_id BIGINT UNSIGNED NOT NULL,
  device_id VARCHAR(128) NULL,
  new_device TINYINT(1) NOT NULL DEFAULT 0,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY idx_audit_client (client_uuid, device_id)
) ENGINE=InnoDB;

-- 5) Keep every existing client_uuid as a customer (email unknown until reconciled).
INSERT IGNORE INTO mt5_clients (client_uuid) SELECT DISTINCT client_uuid FROM mt5_accounts;

-- 6) Prevent the same MT5 account being linked twice.
ALTER TABLE mt5_accounts ADD UNIQUE KEY uq_mt5_login_server (broker_login, broker_server);
