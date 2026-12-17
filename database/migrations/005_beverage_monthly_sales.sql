USE mood_station_reporting;

-- Total penjualan menu minuman per bulan (Coffee, Non Coffee, Tea, Signature, Beverage)
-- dalam gelas. Diisi manual oleh Management sebagai data prakiraan SES.
CREATE TABLE IF NOT EXISTS beverage_monthly_sales (
  sales_month CHAR(7) NOT NULL,
  qty_sold INT UNSIGNED NOT NULL,
  note VARCHAR(255) NULL,
  recorded_by BIGINT UNSIGNED NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (sales_month),
  CONSTRAINT fk_beverage_monthly_sales_user
    FOREIGN KEY (recorded_by) REFERENCES users (id)
    ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT chk_beverage_monthly_sales_month CHECK (
    sales_month REGEXP '^[0-9]{4}-(0[1-9]|1[0-2])$'
  )
) ENGINE=InnoDB;
