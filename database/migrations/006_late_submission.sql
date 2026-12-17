USE mood_station_reporting;

-- Alasan wajib ketika laporan dikirim setelah masa tenggang (maksimal 24 jam).
ALTER TABLE shift_reports
  ADD COLUMN late_reason VARCHAR(500) NULL AFTER shift_note;
