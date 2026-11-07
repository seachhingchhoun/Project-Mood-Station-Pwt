USE mood_station_reporting;

ALTER TABLE sales_report_lines
  MODIFY COLUMN qty_sold INT UNSIGNED NOT NULL;
