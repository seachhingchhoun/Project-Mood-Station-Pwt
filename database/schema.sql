-- Mood Station Cafe reporting system
-- Target: MySQL 8.0.16 or newer

CREATE DATABASE IF NOT EXISTS mood_station_reporting
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE mood_station_reporting;

CREATE TABLE IF NOT EXISTS roles (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  code VARCHAR(30) NOT NULL,
  name VARCHAR(80) NOT NULL,
  description VARCHAR(255) NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uk_roles_code (code)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS users (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  role_id BIGINT UNSIGNED NOT NULL,
  full_name VARCHAR(120) NOT NULL,
  username VARCHAR(80) NOT NULL,
  email VARCHAR(160) NULL,
  password_hash VARCHAR(255) NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  last_login_at DATETIME NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uk_users_username (username),
  UNIQUE KEY uk_users_email (email),
  KEY idx_users_role_active (role_id, is_active),
  CONSTRAINT fk_users_role
    FOREIGN KEY (role_id) REFERENCES roles (id)
    ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS shifts (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  code VARCHAR(30) NOT NULL,
  name VARCHAR(80) NOT NULL,
  start_time TIME NOT NULL,
  end_time TIME NOT NULL,
  crosses_midnight BOOLEAN NOT NULL DEFAULT FALSE,
  submit_deadline_minutes SMALLINT UNSIGNED NOT NULL DEFAULT 60,
  display_order SMALLINT UNSIGNED NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uk_shifts_code (code),
  UNIQUE KEY uk_shifts_display_order (display_order),
  CONSTRAINT chk_shifts_deadline CHECK (submit_deadline_minutes <= 1440)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS system_settings (
  setting_key VARCHAR(100) NOT NULL,
  setting_value VARCHAR(500) NOT NULL,
  value_type ENUM('STRING', 'INTEGER', 'DECIMAL', 'BOOLEAN', 'JSON') NOT NULL DEFAULT 'STRING',
  description VARCHAR(255) NULL,
  updated_by BIGINT UNSIGNED NULL,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (setting_key),
  CONSTRAINT fk_system_settings_user
    FOREIGN KEY (updated_by) REFERENCES users (id)
    ON UPDATE CASCADE ON DELETE SET NULL
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS menu_items (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  code VARCHAR(40) NOT NULL,
  name VARCHAR(140) NOT NULL,
  category VARCHAR(100) NULL,
  current_price DECIMAL(14,2) NOT NULL,
  commission_per_unit DECIMAL(14,2) NOT NULL DEFAULT 500.00,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uk_menu_items_code (code),
  KEY idx_menu_items_active_name (is_active, name),
  CONSTRAINT chk_menu_items_price CHECK (current_price >= 0),
  CONSTRAINT chk_menu_items_commission CHECK (commission_per_unit >= 0)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS inventory_items (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  code VARCHAR(40) NOT NULL,
  name VARCHAR(140) NOT NULL,
  category VARCHAR(100) NULL,
  unit VARCHAR(40) NOT NULL,
  minimum_stock DECIMAL(14,3) NOT NULL DEFAULT 0,
  variance_tolerance DECIMAL(14,3) NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uk_inventory_items_code (code),
  KEY idx_inventory_items_active_name (is_active, name),
  CONSTRAINT chk_inventory_items_minimum CHECK (minimum_stock >= 0),
  CONSTRAINT chk_inventory_items_tolerance CHECK (variance_tolerance >= 0)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS shift_reports (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  report_no VARCHAR(40) NOT NULL,
  operational_date DATE NOT NULL,
  shift_id BIGINT UNSIGNED NOT NULL,
  submitted_by BIGINT UNSIGNED NOT NULL,
  status ENUM('DRAFT', 'SUBMITTED', 'RECORDED', 'REOPENED', 'CANCELLED') NOT NULL DEFAULT 'DRAFT',
  shift_note VARCHAR(500) NULL,
  total_sales_amount DECIMAL(16,2) NOT NULL DEFAULT 0,
  total_commission_amount DECIMAL(16,2) NOT NULL DEFAULT 0,
  submitted_at DATETIME NULL,
  recorded_at DATETIME NULL,
  cancelled_at DATETIME NULL,
  cancellation_reason VARCHAR(500) NULL,
  record_version INT UNSIGNED NOT NULL DEFAULT 1,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uk_shift_reports_report_no (report_no),
  UNIQUE KEY uk_shift_reports_operational_shift (operational_date, shift_id),
  KEY idx_shift_reports_status_date (status, operational_date),
  KEY idx_shift_reports_submitter (submitted_by, operational_date),
  CONSTRAINT fk_shift_reports_shift
    FOREIGN KEY (shift_id) REFERENCES shifts (id)
    ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT fk_shift_reports_submitter
    FOREIGN KEY (submitted_by) REFERENCES users (id)
    ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT chk_shift_reports_totals CHECK (
    total_sales_amount >= 0 AND total_commission_amount >= 0
  ),
  CONSTRAINT chk_shift_reports_cancel_reason CHECK (
    status <> 'CANCELLED' OR cancellation_reason IS NOT NULL
  )
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS sales_report_lines (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  shift_report_id BIGINT UNSIGNED NOT NULL,
  menu_item_id BIGINT UNSIGNED NOT NULL,
  menu_code_snapshot VARCHAR(40) NOT NULL,
  menu_name_snapshot VARCHAR(140) NOT NULL,
  category_snapshot VARCHAR(100) NULL,
  qty_sold INT UNSIGNED NOT NULL,
  unit_price_snapshot DECIMAL(14,2) NOT NULL,
  commission_snapshot DECIMAL(14,2) NOT NULL,
  line_sales_total DECIMAL(16,2)
    GENERATED ALWAYS AS (ROUND(qty_sold * unit_price_snapshot, 2)) STORED,
  line_commission_total DECIMAL(16,2)
    GENERATED ALWAYS AS (ROUND(qty_sold * commission_snapshot, 2)) STORED,
  note VARCHAR(255) NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uk_sales_report_menu (shift_report_id, menu_item_id),
  KEY idx_sales_report_menu_item (menu_item_id),
  CONSTRAINT fk_sales_report_shift
    FOREIGN KEY (shift_report_id) REFERENCES shift_reports (id)
    ON UPDATE CASCADE ON DELETE CASCADE,
  CONSTRAINT fk_sales_report_menu
    FOREIGN KEY (menu_item_id) REFERENCES menu_items (id)
    ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT chk_sales_report_qty CHECK (qty_sold > 0),
  CONSTRAINT chk_sales_report_values CHECK (
    unit_price_snapshot >= 0 AND commission_snapshot >= 0
  )
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS inventory_report_lines (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  shift_report_id BIGINT UNSIGNED NOT NULL,
  inventory_item_id BIGINT UNSIGNED NOT NULL,
  item_code_snapshot VARCHAR(40) NOT NULL,
  item_name_snapshot VARCHAR(140) NOT NULL,
  category_snapshot VARCHAR(100) NULL,
  unit_snapshot VARCHAR(40) NOT NULL,
  opening_qty DECIMAL(14,3) NOT NULL,
  incoming_qty DECIMAL(14,3) NOT NULL DEFAULT 0,
  outgoing_qty DECIMAL(14,3) NOT NULL DEFAULT 0,
  expected_ending_qty DECIMAL(14,3)
    GENERATED ALWAYS AS (opening_qty + incoming_qty - outgoing_qty) STORED,
  actual_ending_qty DECIMAL(14,3) NOT NULL,
  variance_qty DECIMAL(14,3)
    GENERATED ALWAYS AS (
      actual_ending_qty - (opening_qty + incoming_qty - outgoing_qty)
    ) STORED,
  minimum_stock_snapshot DECIMAL(14,3) NOT NULL DEFAULT 0,
  variance_tolerance_snapshot DECIMAL(14,3) NOT NULL DEFAULT 0,
  note VARCHAR(255) NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uk_inventory_report_item (shift_report_id, inventory_item_id),
  KEY idx_inventory_report_item (inventory_item_id),
  CONSTRAINT fk_inventory_report_shift
    FOREIGN KEY (shift_report_id) REFERENCES shift_reports (id)
    ON UPDATE CASCADE ON DELETE CASCADE,
  CONSTRAINT fk_inventory_report_item
    FOREIGN KEY (inventory_item_id) REFERENCES inventory_items (id)
    ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT chk_inventory_report_values CHECK (
    opening_qty >= 0 AND incoming_qty >= 0 AND outgoing_qty >= 0
    AND actual_ending_qty >= 0 AND minimum_stock_snapshot >= 0
    AND variance_tolerance_snapshot >= 0
  )
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS report_flags (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  shift_report_id BIGINT UNSIGNED NOT NULL,
  inventory_report_line_id BIGINT UNSIGNED NULL,
  flag_type ENUM(
    'LATE_SUBMISSION',
    'INVENTORY_VARIANCE',
    'LOW_STOCK',
    'STOCK_CONTINUITY',
    'PRICE_CHANGED',
    'UNUSUAL_VALUE',
    'NEGATIVE_STOCK',
    'OTHER'
  ) NOT NULL,
  severity ENUM('INFO', 'WARNING', 'CRITICAL') NOT NULL DEFAULT 'WARNING',
  message VARCHAR(500) NOT NULL,
  is_resolved BOOLEAN NOT NULL DEFAULT FALSE,
  resolved_by BIGINT UNSIGNED NULL,
  resolved_at DATETIME NULL,
  resolution_note VARCHAR(500) NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_report_flags_open (shift_report_id, is_resolved, severity),
  CONSTRAINT fk_report_flags_shift
    FOREIGN KEY (shift_report_id) REFERENCES shift_reports (id)
    ON UPDATE CASCADE ON DELETE CASCADE,
  CONSTRAINT fk_report_flags_inventory_line
    FOREIGN KEY (inventory_report_line_id) REFERENCES inventory_report_lines (id)
    ON UPDATE CASCADE ON DELETE CASCADE,
  CONSTRAINT fk_report_flags_resolver
    FOREIGN KEY (resolved_by) REFERENCES users (id)
    ON UPDATE CASCADE ON DELETE SET NULL,
  CONSTRAINT chk_report_flags_resolution CHECK (
    is_resolved = FALSE OR resolved_at IS NOT NULL
  )
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS report_status_history (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  shift_report_id BIGINT UNSIGNED NOT NULL,
  from_status ENUM('DRAFT', 'SUBMITTED', 'RECORDED', 'REOPENED', 'CANCELLED') NULL,
  to_status ENUM('DRAFT', 'SUBMITTED', 'RECORDED', 'REOPENED', 'CANCELLED') NOT NULL,
  changed_by BIGINT UNSIGNED NOT NULL,
  reason VARCHAR(500) NULL,
  changed_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_report_status_history (shift_report_id, changed_at),
  CONSTRAINT fk_report_status_shift
    FOREIGN KEY (shift_report_id) REFERENCES shift_reports (id)
    ON UPDATE CASCADE ON DELETE CASCADE,
  CONSTRAINT fk_report_status_user
    FOREIGN KEY (changed_by) REFERENCES users (id)
    ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS report_reopens (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  shift_report_id BIGINT UNSIGNED NOT NULL,
  reopened_by BIGINT UNSIGNED NOT NULL,
  reason VARCHAR(500) NOT NULL,
  reopened_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  resubmitted_at DATETIME NULL,
  PRIMARY KEY (id),
  KEY idx_report_reopens_report (shift_report_id, reopened_at),
  CONSTRAINT fk_report_reopens_shift
    FOREIGN KEY (shift_report_id) REFERENCES shift_reports (id)
    ON UPDATE CASCADE ON DELETE CASCADE,
  CONSTRAINT fk_report_reopens_user
    FOREIGN KEY (reopened_by) REFERENCES users (id)
    ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS purchases (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  purchase_no VARCHAR(40) NOT NULL,
  purchase_date DATE NOT NULL,
  supplier_name VARCHAR(160) NULL,
  status ENUM('DRAFT', 'CONFIRMED', 'CANCELLED') NOT NULL DEFAULT 'DRAFT',
  total_amount DECIMAL(16,2) NOT NULL DEFAULT 0,
  note VARCHAR(500) NULL,
  recorded_by BIGINT UNSIGNED NOT NULL,
  confirmed_at DATETIME NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uk_purchases_no (purchase_no),
  KEY idx_purchases_date_status (purchase_date, status),
  CONSTRAINT fk_purchases_user
    FOREIGN KEY (recorded_by) REFERENCES users (id)
    ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT chk_purchases_total CHECK (total_amount >= 0)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS purchase_lines (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  purchase_id BIGINT UNSIGNED NOT NULL,
  inventory_item_id BIGINT UNSIGNED NOT NULL,
  item_name_snapshot VARCHAR(140) NOT NULL,
  unit_snapshot VARCHAR(40) NOT NULL,
  quantity DECIMAL(14,3) NOT NULL,
  unit_cost DECIMAL(14,2) NOT NULL,
  line_total DECIMAL(16,2)
    GENERATED ALWAYS AS (ROUND(quantity * unit_cost, 2)) STORED,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uk_purchase_item (purchase_id, inventory_item_id),
  CONSTRAINT fk_purchase_lines_purchase
    FOREIGN KEY (purchase_id) REFERENCES purchases (id)
    ON UPDATE CASCADE ON DELETE CASCADE,
  CONSTRAINT fk_purchase_lines_item
    FOREIGN KEY (inventory_item_id) REFERENCES inventory_items (id)
    ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT chk_purchase_lines_values CHECK (quantity > 0 AND unit_cost >= 0)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS stock_adjustments (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  adjustment_no VARCHAR(40) NOT NULL,
  inventory_item_id BIGINT UNSIGNED NOT NULL,
  quantity_before DECIMAL(14,3) NOT NULL,
  quantity_delta DECIMAL(14,3) NOT NULL,
  quantity_after DECIMAL(14,3)
    GENERATED ALWAYS AS (quantity_before + quantity_delta) STORED,
  reason VARCHAR(500) NOT NULL,
  status ENUM('POSTED', 'REVERSED') NOT NULL DEFAULT 'POSTED',
  adjusted_by BIGINT UNSIGNED NOT NULL,
  adjusted_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  reversed_by BIGINT UNSIGNED NULL,
  reversed_at DATETIME NULL,
  reversal_reason VARCHAR(500) NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uk_stock_adjustments_no (adjustment_no),
  KEY idx_stock_adjustments_item_date (inventory_item_id, adjusted_at),
  CONSTRAINT fk_stock_adjustments_item
    FOREIGN KEY (inventory_item_id) REFERENCES inventory_items (id)
    ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT fk_stock_adjustments_user
    FOREIGN KEY (adjusted_by) REFERENCES users (id)
    ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT fk_stock_adjustments_reverser
    FOREIGN KEY (reversed_by) REFERENCES users (id)
    ON UPDATE CASCADE ON DELETE SET NULL,
  CONSTRAINT chk_stock_adjustments_values CHECK (
    quantity_before >= 0
    AND quantity_delta <> 0
    AND quantity_before + quantity_delta >= 0
  ),
  CONSTRAINT chk_stock_adjustments_reversal CHECK (
    status <> 'REVERSED'
    OR (reversed_at IS NOT NULL AND reversal_reason IS NOT NULL)
  )
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS stock_movements (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  inventory_item_id BIGINT UNSIGNED NOT NULL,
  movement_type ENUM(
    'OPENING_BALANCE',
    'PURCHASE_IN',
    'ADJUSTMENT_IN',
    'ADJUSTMENT_OUT',
    'REVERSAL'
  ) NOT NULL,
  quantity_delta DECIMAL(14,3) NOT NULL,
  purchase_line_id BIGINT UNSIGNED NULL,
  stock_adjustment_id BIGINT UNSIGNED NULL,
  note VARCHAR(500) NULL,
  occurred_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  recorded_by BIGINT UNSIGNED NOT NULL,
  PRIMARY KEY (id),
  KEY idx_stock_movements_item_date (inventory_item_id, occurred_at),
  KEY idx_stock_movements_purchase (purchase_line_id),
  KEY idx_stock_movements_adjustment (stock_adjustment_id),
  CONSTRAINT fk_stock_movements_item
    FOREIGN KEY (inventory_item_id) REFERENCES inventory_items (id)
    ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT fk_stock_movements_purchase
    FOREIGN KEY (purchase_line_id) REFERENCES purchase_lines (id)
    ON UPDATE RESTRICT ON DELETE RESTRICT,
  CONSTRAINT fk_stock_movements_adjustment
    FOREIGN KEY (stock_adjustment_id) REFERENCES stock_adjustments (id)
    ON UPDATE RESTRICT ON DELETE RESTRICT,
  CONSTRAINT fk_stock_movements_user
    FOREIGN KEY (recorded_by) REFERENCES users (id)
    ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT chk_stock_movements_delta CHECK (quantity_delta <> 0),
  CONSTRAINT chk_stock_movements_source CHECK (
    (purchase_line_id IS NOT NULL) + (stock_adjustment_id IS NOT NULL) <= 1
  )
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS audit_logs (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  actor_user_id BIGINT UNSIGNED NULL,
  action VARCHAR(100) NOT NULL,
  entity_type VARCHAR(80) NOT NULL,
  entity_id BIGINT UNSIGNED NULL,
  old_values JSON NULL,
  new_values JSON NULL,
  ip_address VARCHAR(45) NULL,
  user_agent VARCHAR(500) NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_audit_logs_entity (entity_type, entity_id, created_at),
  KEY idx_audit_logs_actor (actor_user_id, created_at),
  CONSTRAINT fk_audit_logs_user
    FOREIGN KEY (actor_user_id) REFERENCES users (id)
    ON UPDATE CASCADE ON DELETE SET NULL
) ENGINE=InnoDB;

DROP TRIGGER IF EXISTS trg_sales_lines_ai;
DROP TRIGGER IF EXISTS trg_sales_lines_au;
DROP TRIGGER IF EXISTS trg_sales_lines_ad;
DROP TRIGGER IF EXISTS trg_purchase_lines_ai;
DROP TRIGGER IF EXISTS trg_purchase_lines_au;
DROP TRIGGER IF EXISTS trg_purchase_lines_ad;
DROP TRIGGER IF EXISTS trg_shift_reports_bd;

DELIMITER $$

CREATE TRIGGER trg_sales_lines_ai
AFTER INSERT ON sales_report_lines
FOR EACH ROW
BEGIN
  UPDATE shift_reports
  SET total_sales_amount = (
        SELECT COALESCE(SUM(line_sales_total), 0)
        FROM sales_report_lines
        WHERE shift_report_id = NEW.shift_report_id
      ),
      total_commission_amount = (
        SELECT COALESCE(SUM(line_commission_total), 0)
        FROM sales_report_lines
        WHERE shift_report_id = NEW.shift_report_id
      )
  WHERE id = NEW.shift_report_id;
END$$

CREATE TRIGGER trg_sales_lines_au
AFTER UPDATE ON sales_report_lines
FOR EACH ROW
BEGIN
  UPDATE shift_reports
  SET total_sales_amount = (
        SELECT COALESCE(SUM(line_sales_total), 0)
        FROM sales_report_lines
        WHERE shift_report_id = NEW.shift_report_id
      ),
      total_commission_amount = (
        SELECT COALESCE(SUM(line_commission_total), 0)
        FROM sales_report_lines
        WHERE shift_report_id = NEW.shift_report_id
      )
  WHERE id = NEW.shift_report_id;

  IF OLD.shift_report_id <> NEW.shift_report_id THEN
    UPDATE shift_reports
    SET total_sales_amount = (
          SELECT COALESCE(SUM(line_sales_total), 0)
          FROM sales_report_lines
          WHERE shift_report_id = OLD.shift_report_id
        ),
        total_commission_amount = (
          SELECT COALESCE(SUM(line_commission_total), 0)
          FROM sales_report_lines
          WHERE shift_report_id = OLD.shift_report_id
        )
    WHERE id = OLD.shift_report_id;
  END IF;
END$$

CREATE TRIGGER trg_sales_lines_ad
AFTER DELETE ON sales_report_lines
FOR EACH ROW
BEGIN
  UPDATE shift_reports
  SET total_sales_amount = (
        SELECT COALESCE(SUM(line_sales_total), 0)
        FROM sales_report_lines
        WHERE shift_report_id = OLD.shift_report_id
      ),
      total_commission_amount = (
        SELECT COALESCE(SUM(line_commission_total), 0)
        FROM sales_report_lines
        WHERE shift_report_id = OLD.shift_report_id
      )
  WHERE id = OLD.shift_report_id;
END$$

CREATE TRIGGER trg_purchase_lines_ai
AFTER INSERT ON purchase_lines
FOR EACH ROW
BEGIN
  UPDATE purchases
  SET total_amount = (
    SELECT COALESCE(SUM(line_total), 0)
    FROM purchase_lines
    WHERE purchase_id = NEW.purchase_id
  )
  WHERE id = NEW.purchase_id;
END$$

CREATE TRIGGER trg_purchase_lines_au
AFTER UPDATE ON purchase_lines
FOR EACH ROW
BEGIN
  UPDATE purchases
  SET total_amount = (
    SELECT COALESCE(SUM(line_total), 0)
    FROM purchase_lines
    WHERE purchase_id = NEW.purchase_id
  )
  WHERE id = NEW.purchase_id;

  IF OLD.purchase_id <> NEW.purchase_id THEN
    UPDATE purchases
    SET total_amount = (
      SELECT COALESCE(SUM(line_total), 0)
      FROM purchase_lines
      WHERE purchase_id = OLD.purchase_id
    )
    WHERE id = OLD.purchase_id;
  END IF;
END$$

CREATE TRIGGER trg_purchase_lines_ad
AFTER DELETE ON purchase_lines
FOR EACH ROW
BEGIN
  UPDATE purchases
  SET total_amount = (
    SELECT COALESCE(SUM(line_total), 0)
    FROM purchase_lines
    WHERE purchase_id = OLD.purchase_id
  )
  WHERE id = OLD.purchase_id;
END$$

CREATE TRIGGER trg_shift_reports_bd
BEFORE DELETE ON shift_reports
FOR EACH ROW
BEGIN
  IF OLD.status <> 'DRAFT' THEN
    SIGNAL SQLSTATE '45000'
      SET MESSAGE_TEXT = 'Only DRAFT shift reports may be deleted';
  END IF;
END$$

DELIMITER ;

CREATE OR REPLACE VIEW v_shift_report_recap AS
SELECT
  sr.id AS shift_report_id,
  sr.report_no,
  sr.operational_date,
  s.code AS shift_code,
  s.name AS shift_name,
  u.full_name AS submitted_by_name,
  sr.status,
  COALESCE(sl.total_qty_sold, 0) AS total_qty_sold,
  sr.total_sales_amount,
  sr.total_commission_amount,
  sr.submitted_at,
  sr.recorded_at,
  COUNT(rf.id) AS flag_count,
  SUM(CASE WHEN rf.severity = 'CRITICAL' AND rf.is_resolved = FALSE THEN 1 ELSE 0 END)
    AS open_critical_flag_count,
  MAX(CASE WHEN rf.flag_type = 'LATE_SUBMISSION' THEN 1 ELSE 0 END) AS is_late
FROM shift_reports sr
JOIN shifts s ON s.id = sr.shift_id
JOIN users u ON u.id = sr.submitted_by
LEFT JOIN (
  SELECT shift_report_id, SUM(qty_sold) AS total_qty_sold
  FROM sales_report_lines
  GROUP BY shift_report_id
) sl ON sl.shift_report_id = sr.id
LEFT JOIN report_flags rf ON rf.shift_report_id = sr.id
GROUP BY
  sr.id, sr.report_no, sr.operational_date, s.code, s.name,
  u.full_name, sr.status, sl.total_qty_sold, sr.total_sales_amount,
  sr.total_commission_amount, sr.submitted_at, sr.recorded_at;

CREATE OR REPLACE VIEW v_daily_recap AS
SELECT
  sr.operational_date,
  COUNT(DISTINCT CASE WHEN sr.status = 'RECORDED' THEN sr.id END) AS recorded_shift_count,
  (SELECT COUNT(*) FROM shifts WHERE is_active = TRUE) AS required_shift_count,
  CASE
    WHEN COUNT(DISTINCT CASE WHEN sr.status = 'RECORDED' THEN sr.id END)
         = (SELECT COUNT(*) FROM shifts WHERE is_active = TRUE)
    THEN TRUE ELSE FALSE
  END AS is_complete,
  SUM(CASE WHEN sr.status = 'RECORDED' THEN COALESCE(sl.total_qty_sold, 0) ELSE 0 END)
    AS total_qty_sold,
  SUM(CASE WHEN sr.status = 'RECORDED' THEN sr.total_sales_amount ELSE 0 END)
    AS total_sales_amount,
  SUM(CASE WHEN sr.status = 'RECORDED' THEN sr.total_commission_amount ELSE 0 END)
    AS total_commission_amount,
  SUM(COALESCE(rf.flag_count, 0)) AS flag_count
FROM shift_reports sr
LEFT JOIN (
  SELECT shift_report_id, SUM(qty_sold) AS total_qty_sold
  FROM sales_report_lines
  GROUP BY shift_report_id
) sl ON sl.shift_report_id = sr.id
LEFT JOIN (
  SELECT shift_report_id, COUNT(*) AS flag_count
  FROM report_flags
  GROUP BY shift_report_id
) rf ON rf.shift_report_id = sr.id
GROUP BY sr.operational_date;

CREATE OR REPLACE VIEW v_monthly_recap AS
SELECT
  DATE_FORMAT(operational_date, '%Y-%m') AS report_month,
  COUNT(*) AS operational_day_count,
  SUM(is_complete) AS complete_day_count,
  SUM(total_qty_sold) AS total_qty_sold,
  SUM(total_sales_amount) AS total_sales_amount,
  SUM(total_commission_amount) AS total_commission_amount,
  SUM(flag_count) AS flag_count
FROM v_daily_recap
GROUP BY DATE_FORMAT(operational_date, '%Y-%m');

CREATE OR REPLACE VIEW v_latest_inventory_position AS
SELECT
  ranked.inventory_item_id,
  ranked.item_code_snapshot,
  ranked.item_name_snapshot,
  ranked.unit_snapshot,
  ranked.actual_ending_qty,
  ranked.minimum_stock_snapshot,
  ranked.variance_qty,
  ranked.operational_date,
  ranked.shift_id,
  ranked.shift_report_id
FROM (
  SELECT
    irl.inventory_item_id,
    irl.item_code_snapshot,
    irl.item_name_snapshot,
    irl.unit_snapshot,
    irl.actual_ending_qty,
    irl.minimum_stock_snapshot,
    irl.variance_qty,
    sr.operational_date,
    sr.shift_id,
    sr.id AS shift_report_id,
    ROW_NUMBER() OVER (
      PARTITION BY irl.inventory_item_id
      ORDER BY sr.operational_date DESC, s.display_order DESC, sr.recorded_at DESC
    ) AS row_num
  FROM inventory_report_lines irl
  JOIN shift_reports sr ON sr.id = irl.shift_report_id AND sr.status = 'RECORDED'
  JOIN shifts s ON s.id = sr.shift_id
) ranked
WHERE ranked.row_num = 1;

