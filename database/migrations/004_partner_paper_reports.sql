USE mood_station_reporting;

START TRANSACTION;

INSERT INTO roles (code, name, description)
VALUES ('STAFF', 'Staff', 'Inputs and submits one combined end-of-shift report.')
ON DUPLICATE KEY UPDATE name = VALUES(name), description = VALUES(description);

INSERT INTO shifts (
  code, name, start_time, end_time, crosses_midnight,
  submit_deadline_minutes, display_order, is_active
)
VALUES ('SHIFT_1', 'Pagi', '07:00:00', '15:00:00', FALSE, 60, 1, TRUE)
ON DUPLICATE KEY UPDATE
  name = VALUES(name), start_time = VALUES(start_time), end_time = VALUES(end_time),
  crosses_midnight = VALUES(crosses_midnight), submit_deadline_minutes = VALUES(submit_deadline_minutes),
  display_order = VALUES(display_order), is_active = VALUES(is_active);

-- The partner confirmed that these two paper sheets contain the complete
-- menu and inventory lists. Master rows are repeated here so the historical
-- snapshots can be imported before the normal idempotent seed runs.
INSERT INTO menu_items (code, name, category, current_price, commission_per_unit, is_active)
VALUES
  ('MSM-001', 'Choco Mood Cheesecake', 'Dessert', 23000, 500, TRUE),
  ('MSM-002', 'Hot Cappuccino', 'Coffee', 7000, 500, TRUE),
  ('MSM-003', 'Hot Hazelnut', 'Coffee', 9000, 500, TRUE),
  ('MSM-004', 'Iced Almond Latte', 'Coffee', 13000, 500, TRUE),
  ('MSM-005', 'Iced Americano', 'Coffee', 13000, 500, TRUE),
  ('MSM-006', 'Iced Blue Senata', 'Signature', 17000, 500, TRUE),
  ('MSM-007', 'Iced Cappuccino', 'Coffee', 15000, 500, TRUE),
  ('MSM-008', 'Iced Caramel Latte', 'Coffee', 13000, 500, TRUE),
  ('MSM-009', 'Iced Hazelnut', 'Coffee', 13000, 500, TRUE),
  ('MSM-010', 'Iced Vanilla Latte', 'Coffee', 13000, 500, TRUE),
  ('MSM-011', 'Hot Tea', 'Tea', 6000, 500, TRUE),
  ('MSM-012', 'Iced Chocolate Bliss', 'Non Coffee', 15000, 500, TRUE),
  ('MSM-013', 'Iced Matcha Latte', 'Non Coffee', 17000, 500, TRUE),
  ('MSM-014', 'Iced Tea', 'Tea', 8000, 500, TRUE),
  ('MSM-015', 'Iced Teh Tarik', 'Tea', 15000, 500, TRUE),
  ('MSM-016', 'Mineral Water', 'Beverage', 5000, 500, TRUE),
  ('MSM-017', 'Mie Goreng', 'Food', 8000, 500, TRUE),
  ('MSM-018', 'Mie Goreng Telur', 'Food', 11000, 500, TRUE),
  ('MSM-019', 'Mie Kuah', 'Food', 8000, 500, TRUE),
  ('MSM-020', 'Mie Kuah Telur', 'Food', 11000, 500, TRUE),
  ('MSM-021', 'C. Bulgogi', 'Rice Bowl', 29000, 500, TRUE),
  ('MSM-022', 'C. Spicy', 'Rice Bowl', 29000, 500, TRUE),
  ('MSM-023', 'Spicy Beef Bowl', 'Rice Bowl', 11000, 500, TRUE),
  ('MSM-024', 'Cireng', 'Snack', 8000, 500, TRUE),
  ('MSM-025', 'Dimsum', 'Snack', 11000, 500, TRUE),
  ('MSM-026', 'Dimsum Plamboyan', 'Snack', 14000, 500, TRUE),
  ('MSM-027', 'French Fries', 'Snack', 9000, 500, TRUE),
  ('MSM-028', 'Otak-otak', 'Snack', 8000, 500, TRUE)
ON DUPLICATE KEY UPDATE
  name = VALUES(name), category = VALUES(category), current_price = VALUES(current_price),
  commission_per_unit = VALUES(commission_per_unit), is_active = TRUE;

INSERT INTO inventory_items (code, name, category, unit, minimum_stock, variance_tolerance, is_active)
VALUES
  ('MSI-001', 'Cup Panas', 'Packaging', 'pcs', 0, 0, TRUE),
  ('MSI-002', 'Cup Dingin', 'Packaging', 'pcs', 0, 0, TRUE),
  ('MSI-003', 'Cup Camilan', 'Packaging', 'pcs', 0, 0, TRUE),
  ('MSI-004', 'Cup Ricebowl', 'Packaging', 'pcs', 0, 0, TRUE),
  ('MSI-005', 'Tutup Cup Panas', 'Packaging', 'pcs', 0, 0, TRUE),
  ('MSI-006', 'Tutup Cup Dingin', 'Packaging', 'pcs', 0, 0, TRUE),
  ('MSI-007', 'Tutup Cup Ricebowl', 'Packaging', 'pcs', 0, 0, TRUE),
  ('MSI-008', 'Air Mineral', 'Beverage Stock', 'pcs', 0, 0, TRUE),
  ('MSI-009', 'Cappuccino NS', 'Beverage Stock', 'pcs', 0, 0, TRUE),
  ('MSI-010', 'Cappuccino WS', 'Beverage Stock', 'pcs', 0, 0, TRUE),
  ('MSI-011', 'Caramel Latte NS', 'Beverage Stock', 'pcs', 0, 0, TRUE),
  ('MSI-012', 'Caramel Latte WS', 'Beverage Stock', 'pcs', 0, 0, TRUE),
  ('MSI-013', 'Hazelnut NS', 'Beverage Stock', 'pcs', 0, 0, TRUE),
  ('MSI-014', 'Hazelnut WS', 'Beverage Stock', 'pcs', 0, 0, TRUE),
  ('MSI-015', 'Vanilla Latte NS', 'Beverage Stock', 'pcs', 0, 0, TRUE),
  ('MSI-016', 'Vanilla Latte WS', 'Beverage Stock', 'pcs', 0, 0, TRUE),
  ('MSI-017', 'Almond Latte NS', 'Beverage Stock', 'pcs', 0, 0, TRUE),
  ('MSI-018', 'Almond Latte WS', 'Beverage Stock', 'pcs', 0, 0, TRUE),
  ('MSI-019', 'Americano', 'Beverage Stock', 'pcs', 0, 0, TRUE),
  ('MSI-020', 'Teh Tarik', 'Beverage Stock', 'pcs', 0, 0, TRUE),
  ('MSI-021', 'Coklat', 'Beverage Stock', 'pcs', 0, 0, TRUE),
  ('MSI-022', 'Sugar Ice', 'Beverage Stock', 'pcs', 0, 0, TRUE),
  ('MSI-023', 'Sugar Hot', 'Beverage Stock', 'pcs', 0, 0, TRUE),
  ('MSI-024', 'Mie Goreng', 'Food Stock', 'pcs', 0, 0, TRUE),
  ('MSI-025', 'Mie Kuah', 'Food Stock', 'pcs', 0, 0, TRUE),
  ('MSI-026', 'Telur', 'Food Stock', 'pcs', 0, 0, TRUE),
  ('MSI-027', 'C. Spicy', 'Food Stock', 'pcs', 0, 0, TRUE),
  ('MSI-028', 'C. Bulgogi', 'Food Stock', 'pcs', 0, 0, TRUE),
  ('MSI-029', 'B. Bulgogi', 'Food Stock', 'pcs', 0, 0, TRUE),
  ('MSI-030', 'Otak-otak', 'Food Stock', 'pcs', 0, 0, TRUE),
  ('MSI-031', 'Cireng', 'Food Stock', 'pcs', 0, 0, TRUE),
  ('MSI-032', 'French Fries', 'Food Stock', 'pcs', 0, 0, TRUE),
  ('MSI-033', 'Dimsum', 'Food Stock', 'pcs', 0, 0, TRUE),
  ('MSI-034', 'Dimsum Rawit', 'Food Stock', 'pcs', 0, 0, TRUE),
  ('MSI-035', 'Dimsum Plamboyan', 'Food Stock', 'pcs', 0, 0, TRUE),
  ('MSI-036', 'Mini Pao', 'Food Stock', 'pcs', 0, 0, TRUE),
  ('MSI-037', 'Iced Caramel Latte', 'Ready Product', 'pcs', 0, 0, TRUE),
  ('MSI-038', 'Iced Hazelnut', 'Ready Product', 'pcs', 0, 0, TRUE),
  ('MSI-039', 'Iced Almond Latte', 'Ready Product', 'pcs', 0, 0, TRUE),
  ('MSI-040', 'Iced Vanilla Latte', 'Ready Product', 'pcs', 0, 0, TRUE),
  ('MSI-041', 'Iced Cappuccino', 'Ready Product', 'pcs', 0, 0, TRUE),
  ('MSI-042', 'Iced Matcha Latte', 'Ready Product', 'pcs', 0, 0, TRUE),
  ('MSI-043', 'Iced Blue Senata', 'Ready Product', 'pcs', 0, 0, TRUE),
  ('MSI-044', 'Choco Cheesecake', 'Food Stock', 'pcs', 0, 0, TRUE),
  ('MSI-045', 'Sambal Terasi', 'Food Stock', 'pcs', 0, 0, TRUE),
  ('MSI-046', 'Oishi Sponge', 'Snack Stock', 'pcs', 0, 0, TRUE),
  ('MSI-047', 'Tango Vanilla', 'Snack Stock', 'pcs', 0, 0, TRUE),
  ('MSI-048', 'Qtela Balado', 'Snack Stock', 'pcs', 0, 0, TRUE),
  ('MSI-049', 'Chitato', 'Snack Stock', 'pcs', 0, 0, TRUE)
ON DUPLICATE KEY UPDATE
  name = VALUES(name), category = VALUES(category), unit = VALUES(unit),
  minimum_stock = VALUES(minimum_stock), variance_tolerance = VALUES(variance_tolerance), is_active = TRUE;

UPDATE menu_items SET is_active = FALSE WHERE code IN ('COF-001', 'COF-002', 'NON-001', 'TEA-001', 'FOD-001');
UPDATE inventory_items SET is_active = FALSE WHERE code IN ('INV-001', 'INV-002', 'INV-003', 'INV-004');

INSERT INTO users (role_id, full_name, username, email, password_hash, is_active, must_change_password)
SELECT id, 'Zalia (Arsip Mitra)', 'partner-paper-import', 'partner-paper-import@moodstation.local',
       '$2b$12$7E4PnisSAOyFZBAynvftfOfgQmiz4jv9wQriPtxrZAdrNOanUzryO', FALSE, TRUE
FROM roles WHERE code = 'STAFF'
ON DUPLICATE KEY UPDATE full_name = VALUES(full_name), role_id = VALUES(role_id), is_active = FALSE;

SET @import_user_id = (SELECT id FROM users WHERE username = 'partner-paper-import');
SET @shift_pagi_id = (SELECT id FROM shifts WHERE code = 'SHIFT_1');

INSERT INTO shift_reports (
  report_no, operational_date, shift_id, submitted_by, status, shift_note,
  submitted_at, recorded_at, created_at, updated_at
) VALUES
  ('IMP-INV-20260917-01', '2026-09-17', @shift_pagi_id, @import_user_id, 'RECORDED',
   'Migrasi lembar inventory mitra. Sumber hanya memuat inventory; stok minimum dan keterangan kosong pada kertas.',
   '2026-09-17 15:00:00', '2026-09-17 15:00:00', '2026-09-17 15:00:00', '2026-09-17 15:00:00'),
  ('IMP-SLS-20260920-01', '2026-09-20', @shift_pagi_id, @import_user_id, 'RECORDED',
   'Migrasi lembar penjualan mitra. Total sistem dihitung ulang dari setiap baris sumber.',
   '2026-09-20 15:00:00', '2026-09-20 15:00:00', '2026-09-20 15:00:00', '2026-09-20 15:00:00')
ON DUPLICATE KEY UPDATE
  submitted_by = VALUES(submitted_by), status = 'RECORDED', shift_note = VALUES(shift_note),
  submitted_at = VALUES(submitted_at), recorded_at = VALUES(recorded_at);

SET @inventory_report_id = (SELECT id FROM shift_reports WHERE report_no = 'IMP-INV-20260917-01');
SET @sales_report_id = (SELECT id FROM shift_reports WHERE report_no = 'IMP-SLS-20260920-01');

INSERT INTO inventory_report_lines (
  shift_report_id, inventory_item_id, item_code_snapshot, item_name_snapshot,
  category_snapshot, unit_snapshot, opening_qty, incoming_qty, outgoing_qty,
  actual_ending_qty, minimum_stock_snapshot, variance_tolerance_snapshot, note
)
SELECT @inventory_report_id, item.id, item.code, item.name, item.category, item.unit, source.opening_qty, 0, source.outgoing_qty,
       source.actual_qty, item.minimum_stock, item.variance_tolerance, source.note
FROM inventory_items item
JOIN (
  SELECT 'MSI-001' code, 392 opening_qty, 1 outgoing_qty, 391 actual_qty, NULL note UNION ALL
  SELECT 'MSI-002', 447, 37, 410, NULL UNION ALL
  SELECT 'MSI-003', 402, 12, 390, 'Stok awal merupakan angka koreksi yang terbaca pada kertas.' UNION ALL
  SELECT 'MSI-004', 192, 18, 174, NULL UNION ALL
  SELECT 'MSI-005', 396, 1, 390, 'Angka sumber menghasilkan variance -5.' UNION ALL
  SELECT 'MSI-006', 858, 37, 826, 'Angka sumber menghasilkan variance +5.' UNION ALL
  SELECT 'MSI-007', 118, 0, 118, NULL UNION ALL
  SELECT 'MSI-008', 15, 1, 14, NULL UNION ALL
  SELECT 'MSI-009', 56, 0, 56, NULL UNION ALL
  SELECT 'MSI-010', 93, 0, 93, NULL UNION ALL
  SELECT 'MSI-011', 59, 0, 59, NULL UNION ALL
  SELECT 'MSI-012', 98, 0, 98, NULL UNION ALL
  SELECT 'MSI-013', 89, 0, 89, NULL UNION ALL
  SELECT 'MSI-014', 50, 0, 50, NULL UNION ALL
  SELECT 'MSI-015', 40, 0, 40, NULL UNION ALL
  SELECT 'MSI-016', 33, 0, 33, NULL UNION ALL
  SELECT 'MSI-017', 33, 0, 33, NULL UNION ALL
  SELECT 'MSI-018', 34, 0, 34, NULL UNION ALL
  SELECT 'MSI-019', 126, 2, 124, NULL UNION ALL
  SELECT 'MSI-020', 50, 2, 48, NULL UNION ALL
  SELECT 'MSI-021', 71, 3, 68, 'Stok akhir terbaca sebagai angka koreksi 68.' UNION ALL
  SELECT 'MSI-022', 42, 2, 40, NULL UNION ALL
  SELECT 'MSI-023', 21, 0, 21, NULL UNION ALL
  SELECT 'MSI-024', 113, 6, 107, NULL UNION ALL
  SELECT 'MSI-025', 114, 3, 111, NULL UNION ALL
  SELECT 'MSI-026', 69, 16, 52, 'Angka sumber menghasilkan variance -1.' UNION ALL
  SELECT 'MSI-027', 11, 0, 11, NULL UNION ALL
  SELECT 'MSI-028', 7, 0, 7, NULL UNION ALL
  SELECT 'MSI-029', 12, 0, 12, NULL UNION ALL
  SELECT 'MSI-030', 82, 2, 80, NULL UNION ALL
  SELECT 'MSI-031', 75, 3, 57, 'Angka sumber menghasilkan variance -15.' UNION ALL
  SELECT 'MSI-032', 31, 4, 27, 'Stok awal merupakan angka koreksi yang terbaca pada kertas.' UNION ALL
  SELECT 'MSI-033', 170, 1, 169, 'Stok awal merupakan angka koreksi yang terbaca pada kertas.' UNION ALL
  SELECT 'MSI-034', 29, 0, 29, NULL UNION ALL
  SELECT 'MSI-035', 51, 0, 51, NULL UNION ALL
  SELECT 'MSI-036', 77, 1, 76, NULL UNION ALL
  SELECT 'MSI-037', 92, 7, 85, NULL UNION ALL
  SELECT 'MSI-038', 91, 2, 89, NULL UNION ALL
  SELECT 'MSI-039', 83, 5, 81, 'Angka sumber menghasilkan variance +3.' UNION ALL
  SELECT 'MSI-040', 107, 6, 100, 'Angka sumber menghasilkan variance -1.' UNION ALL
  SELECT 'MSI-041', 104, 6, 99, 'Angka sumber menghasilkan variance +1.' UNION ALL
  SELECT 'MSI-042', 51, 2, 49, NULL UNION ALL
  SELECT 'MSI-043', 108, 1, 107, NULL UNION ALL
  SELECT 'MSI-044', 9, 1, 8, NULL UNION ALL
  SELECT 'MSI-045', 117, 9, 109, 'Angka sumber menghasilkan variance +1.' UNION ALL
  SELECT 'MSI-046', 10, 0, 10, NULL UNION ALL
  SELECT 'MSI-047', 13, 0, 13, NULL UNION ALL
  SELECT 'MSI-048', 20, 0, 20, NULL UNION ALL
  SELECT 'MSI-049', 5, 0, 5, NULL
) source ON source.code = item.code
ON DUPLICATE KEY UPDATE
  item_code_snapshot = VALUES(item_code_snapshot), item_name_snapshot = VALUES(item_name_snapshot),
  category_snapshot = VALUES(category_snapshot), unit_snapshot = VALUES(unit_snapshot),
  opening_qty = VALUES(opening_qty), incoming_qty = VALUES(incoming_qty),
  outgoing_qty = VALUES(outgoing_qty), actual_ending_qty = VALUES(actual_ending_qty),
  minimum_stock_snapshot = VALUES(minimum_stock_snapshot),
  variance_tolerance_snapshot = VALUES(variance_tolerance_snapshot), note = VALUES(note);

INSERT INTO sales_report_lines (
  shift_report_id, menu_item_id, menu_code_snapshot, menu_name_snapshot,
  category_snapshot, qty_sold, unit_price_snapshot, commission_snapshot, note
)
SELECT @sales_report_id, item.id, item.code, item.name, item.category,
       source.qty_sold, source.unit_price, 500, NULL
FROM menu_items item
JOIN (
  SELECT 'MSM-001' code, 2 qty_sold, 23000 unit_price UNION ALL
  SELECT 'MSM-002', 1, 7000 UNION ALL
  SELECT 'MSM-003', 1, 9000 UNION ALL
  SELECT 'MSM-004', 2, 13000 UNION ALL
  SELECT 'MSM-005', 2, 13000 UNION ALL
  SELECT 'MSM-006', 1, 17000 UNION ALL
  SELECT 'MSM-007', 1, 15000 UNION ALL
  SELECT 'MSM-008', 10, 13000 UNION ALL
  SELECT 'MSM-009', 1, 13000 UNION ALL
  SELECT 'MSM-010', 7, 13000 UNION ALL
  SELECT 'MSM-011', 1, 6000 UNION ALL
  SELECT 'MSM-012', 3, 15000 UNION ALL
  SELECT 'MSM-013', 4, 17000 UNION ALL
  SELECT 'MSM-014', 8, 8000 UNION ALL
  SELECT 'MSM-015', 3, 15000 UNION ALL
  SELECT 'MSM-016', 4, 5000 UNION ALL
  SELECT 'MSM-017', 4, 8000 UNION ALL
  SELECT 'MSM-018', 4, 11000 UNION ALL
  SELECT 'MSM-019', 6, 8000 UNION ALL
  SELECT 'MSM-020', 4, 11000 UNION ALL
  SELECT 'MSM-021', 1, 29000 UNION ALL
  SELECT 'MSM-022', 3, 29000 UNION ALL
  SELECT 'MSM-023', 3, 11000 UNION ALL
  SELECT 'MSM-024', 3, 8000 UNION ALL
  SELECT 'MSM-025', 4, 11000 UNION ALL
  SELECT 'MSM-026', 2, 14000 UNION ALL
  SELECT 'MSM-027', 9, 9000 UNION ALL
  SELECT 'MSM-028', 4, 8000
) source ON source.code = item.code
ON DUPLICATE KEY UPDATE
  menu_code_snapshot = VALUES(menu_code_snapshot), menu_name_snapshot = VALUES(menu_name_snapshot),
  category_snapshot = VALUES(category_snapshot), qty_sold = VALUES(qty_sold),
  unit_price_snapshot = VALUES(unit_price_snapshot), commission_snapshot = VALUES(commission_snapshot);

INSERT INTO report_flags (shift_report_id, inventory_report_line_id, flag_type, severity, message, is_resolved)
SELECT @inventory_report_id, line.id, 'INVENTORY_VARIANCE', 'WARNING',
       CONCAT(line.item_name_snapshot, ' memiliki selisih ', line.variance_qty, ' ', line.unit_snapshot,
              ' berdasarkan angka pada kertas mitra.'), FALSE
FROM inventory_report_lines line
WHERE line.shift_report_id = @inventory_report_id
  AND ABS(line.variance_qty) > line.variance_tolerance_snapshot
  AND NOT EXISTS (
    SELECT 1 FROM report_flags flag
    WHERE flag.shift_report_id = line.shift_report_id
      AND flag.inventory_report_line_id = line.id
      AND flag.flag_type = 'INVENTORY_VARIANCE'
  );

INSERT INTO report_flags (shift_report_id, flag_type, severity, message, is_resolved)
SELECT @sales_report_id, 'UNUSUAL_VALUE', 'INFO',
       'Total tertulis pada sumber terbaca Rp1.147.400, sedangkan penjumlahan 28 baris menghasilkan Rp1.154.000. Sistem menyimpan hasil per baris.', FALSE
WHERE NOT EXISTS (
  SELECT 1 FROM report_flags
  WHERE shift_report_id = @sales_report_id AND flag_type = 'UNUSUAL_VALUE'
);

INSERT INTO report_status_history (shift_report_id, from_status, to_status, changed_by, reason, changed_at)
SELECT report.id, NULL, 'RECORDED', @import_user_id,
       'Migrasi arsip laporan manual yang diberikan mitra.', report.recorded_at
FROM shift_reports report
WHERE report.id IN (@inventory_report_id, @sales_report_id)
  AND NOT EXISTS (
    SELECT 1 FROM report_status_history history
    WHERE history.shift_report_id = report.id AND history.reason = 'Migrasi arsip laporan manual yang diberikan mitra.'
  );

INSERT INTO audit_logs (actor_user_id, action, entity_type, entity_id, new_values, created_at)
SELECT @import_user_id, 'IMPORT', 'shift_report', report.id,
       JSON_OBJECT('report_no', report.report_no, 'source', 'partner_paper_sheet'), report.recorded_at
FROM shift_reports report
WHERE report.id IN (@inventory_report_id, @sales_report_id)
  AND NOT EXISTS (
    SELECT 1 FROM audit_logs audit
    WHERE audit.entity_type = 'shift_report' AND audit.entity_id = report.id AND audit.action = 'IMPORT'
  );

COMMIT;
