-- Run once on the portal MySQL database. Additive only: no rows deleted, no tokens changed.
-- 1) Check first: must return no rows before step 6.
--    SELECT broker_login, broker_server, COUNT(*) FROM mt5_accounts GROUP BY 1,2 HAVING COUNT(*) > 1;

-- mt5_clients already exists (client_uuid UNIQUE, email UNIQUE): not created or altered here.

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

-- 5) Check (read-only): accounts whose client_uuid has no mt5_clients row cannot use connect.php
--    until reconciled. Must return 0 rows; no automatic insert is done.
--    SELECT DISTINCT a.client_uuid FROM mt5_accounts a LEFT JOIN mt5_clients c ON c.client_uuid=a.client_uuid WHERE c.client_uuid IS NULL;

-- 6) Prevent the same MT5 account being linked twice.
ALTER TABLE mt5_accounts ADD UNIQUE KEY uq_mt5_login_server (broker_login, broker_server);
