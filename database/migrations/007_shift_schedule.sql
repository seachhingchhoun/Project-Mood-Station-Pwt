USE mood_station_reporting;

-- Jadwal baru: Full Time (Pagi 08.00-17.00, Malam 16.00-00.00) dan
-- Limited Hour (Shift 1 00.00-04.00, Shift 2 04.00-08.00). Baris jadwal baru diisi oleh seed.sql.

-- Baris lama yang jamnya sudah diubah ke jadwal baru cukup diganti kodenya.
UPDATE IGNORE shifts SET code = 'FULL_PAGI' WHERE code = 'SHIFT_1' AND start_time = '08:00:00' AND end_time = '17:00:00';
UPDATE IGNORE shifts SET code = 'FULL_MALAM' WHERE code = 'SHIFT_2' AND start_time = '16:00:00' AND end_time = '00:00:00';
UPDATE IGNORE shifts SET code = 'LIMITED_1' WHERE code = 'SHIFT_3' AND start_time = '00:00:00' AND end_time = '04:00:00';

-- Jadwal lama dinonaktifkan, bukan dihapus, agar laporan lama tetap menampilkan shift dan jam aslinya.
UPDATE shifts SET is_active = FALSE, display_order = 100 + id WHERE code IN ('SHIFT_1', 'SHIFT_2', 'SHIFT_3');

-- Urutan tampil tidak lagi sama dengan urutan jam, jadi posisi stok terakhir memakai jam mulai.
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
      ORDER BY sr.operational_date DESC, s.start_time DESC, sr.recorded_at DESC
    ) AS row_num
  FROM inventory_report_lines irl
  JOIN shift_reports sr ON sr.id = irl.shift_report_id AND sr.status = 'RECORDED'
  JOIN shifts s ON s.id = sr.shift_id
) ranked
WHERE ranked.row_num = 1;
