USE mood_station_reporting;

INSERT INTO roles (code, name, description)
VALUES
  ('STAFF', 'Staff', 'Inputs and submits one combined end-of-shift report.'),
  ('MANAGEMENT', 'Management', 'Monitors recaps and manages controlled operational data.')
ON DUPLICATE KEY UPDATE
  name = VALUES(name),
  description = VALUES(description);

INSERT INTO shifts (
  code, name, start_time, end_time, crosses_midnight,
  submit_deadline_minutes, display_order, is_active
)
VALUES
  INSERT INTO shifts (
    code,
    name,
    start_time,
    end_time,
    crosses_midnight,
    submit_deadline_minutes,
    display_order,
    is_active
)
VALUES
    ('FULL_PAGI', 'Full Time - Pagi', '08:00:00', '17:00:00', FALSE, 60, 1, TRUE),
    ('FULL_MALAM', 'Full Time - Malam', '16:00:00', '00:00:00', TRUE, 60, 2, TRUE),
    ('LIMITED_1', 'Limited Hours - Shift 1', '00:00:00', '04:00:00', FALSE, 60, 3, TRUE),
    ('LIMITED_2', 'Limited Hours - Shift 2', '04:00:00', '08:00:00', FALSE, 60, 4, TRUE)
ON DUPLICATE KEY UPDATE
    name = VALUES(name),
    start_time = VALUES(start_time),
    end_time = VALUES(end_time),
    crosses_midnight = VALUES(crosses_midnight),
    submit_deadline_minutes = VALUES(submit_deadline_minutes),
    display_order = VALUES(display_order),
    is_active = VALUES(is_active);

INSERT INTO system_settings (
  setting_key, setting_value, value_type, description
)
VALUES
  ('default_commission_per_unit', '500.00', 'DECIMAL', 'Default menu commission until partner confirmation.'),
  ('shift_submit_lead_minutes', '30', 'INTEGER', 'Submit opens this many minutes before a shift ends.'),
  ('submission_deadline_minutes', '60', 'INTEGER', 'Maximum delay after a shift ends before a late flag is raised.'),
  ('operational_date_rule', 'SHIFT_START_DATE', 'STRING', 'Night shift belongs to the date on which it starts.'),
  ('auto_inventory_deduction_from_sales', 'false', 'BOOLEAN', 'MVP does not deduct inventory from menu sales automatically.'),
  ('default_variance_tolerance', '0.000', 'DECIMAL', 'Default per-item inventory variance tolerance.'),
  ('reports_require_management_approval', 'false', 'BOOLEAN', 'Valid reports are recorded without per-shift approval.')
ON DUPLICATE KEY UPDATE
  setting_value = VALUES(setting_value),
  value_type = VALUES(value_type),
  description = VALUES(description);

INSERT INTO menu_items (code, name, category, current_price, commission_per_unit, is_active)
VALUES
  ('MSM-001', 'Choco Mood Cheesecake', 'Dessert', 23000.00, 500.00, TRUE),
  ('MSM-002', 'Hot Cappuccino', 'Coffee', 7000.00, 500.00, TRUE),
  ('MSM-003', 'Hot Hazelnut', 'Coffee', 9000.00, 500.00, TRUE),
  ('MSM-004', 'Iced Almond Latte', 'Coffee', 13000.00, 500.00, TRUE),
  ('MSM-005', 'Iced Americano', 'Coffee', 13000.00, 500.00, TRUE),
  ('MSM-006', 'Iced Blue Senata', 'Signature', 17000.00, 500.00, TRUE),
  ('MSM-007', 'Iced Cappuccino', 'Coffee', 15000.00, 500.00, TRUE),
  ('MSM-008', 'Iced Caramel Latte', 'Coffee', 13000.00, 500.00, TRUE),
  ('MSM-009', 'Iced Hazelnut', 'Coffee', 13000.00, 500.00, TRUE),
  ('MSM-010', 'Iced Vanilla Latte', 'Coffee', 13000.00, 500.00, TRUE),
  ('MSM-011', 'Hot Tea', 'Tea', 6000.00, 500.00, TRUE),
  ('MSM-012', 'Iced Chocolate Bliss', 'Non Coffee', 15000.00, 500.00, TRUE),
  ('MSM-013', 'Iced Matcha Latte', 'Non Coffee', 17000.00, 500.00, TRUE),
  ('MSM-014', 'Iced Tea', 'Tea', 8000.00, 500.00, TRUE),
  ('MSM-015', 'Iced Teh Tarik', 'Tea', 15000.00, 500.00, TRUE),
  ('MSM-016', 'Mineral Water', 'Beverage', 5000.00, 500.00, TRUE),
  ('MSM-017', 'Mie Goreng', 'Food', 8000.00, 500.00, TRUE),
  ('MSM-018', 'Mie Goreng Telur', 'Food', 11000.00, 500.00, TRUE),
  ('MSM-019', 'Mie Kuah', 'Food', 8000.00, 500.00, TRUE),
  ('MSM-020', 'Mie Kuah Telur', 'Food', 11000.00, 500.00, TRUE),
  ('MSM-021', 'C. Bulgogi', 'Rice Bowl', 29000.00, 500.00, TRUE),
  ('MSM-022', 'C. Spicy', 'Rice Bowl', 29000.00, 500.00, TRUE),
  ('MSM-023', 'Spicy Beef Bowl', 'Rice Bowl', 11000.00, 500.00, TRUE),
  ('MSM-024', 'Cireng', 'Snack', 8000.00, 500.00, TRUE),
  ('MSM-025', 'Dimsum', 'Snack', 11000.00, 500.00, TRUE),
  ('MSM-026', 'Dimsum Plamboyan', 'Snack', 14000.00, 500.00, TRUE),
  ('MSM-027', 'French Fries', 'Snack', 9000.00, 500.00, TRUE),
  ('MSM-028', 'Otak-otak', 'Snack', 8000.00, 500.00, TRUE)
ON DUPLICATE KEY UPDATE
  name = VALUES(name), category = VALUES(category), current_price = VALUES(current_price),
  commission_per_unit = VALUES(commission_per_unit), is_active = VALUES(is_active);

UPDATE menu_items
SET is_active = FALSE
WHERE code IN ('COF-001', 'COF-002', 'NON-001', 'TEA-001', 'FOD-001');

INSERT INTO inventory_items (code, name, category, unit, minimum_stock, variance_tolerance, is_active)
VALUES
  ('MSI-001', 'Cup Panas', 'Packaging', 'pcs', 0.000, 0.000, TRUE),
  ('MSI-002', 'Cup Dingin', 'Packaging', 'pcs', 0.000, 0.000, TRUE),
  ('MSI-003', 'Cup Camilan', 'Packaging', 'pcs', 0.000, 0.000, TRUE),
  ('MSI-004', 'Cup Ricebowl', 'Packaging', 'pcs', 0.000, 0.000, TRUE),
  ('MSI-005', 'Tutup Cup Panas', 'Packaging', 'pcs', 0.000, 0.000, TRUE),
  ('MSI-006', 'Tutup Cup Dingin', 'Packaging', 'pcs', 0.000, 0.000, TRUE),
  ('MSI-007', 'Tutup Cup Ricebowl', 'Packaging', 'pcs', 0.000, 0.000, TRUE),
  ('MSI-008', 'Air Mineral', 'Beverage Stock', 'pcs', 0.000, 0.000, TRUE),
  ('MSI-009', 'Cappuccino NS', 'Beverage Stock', 'pcs', 0.000, 0.000, TRUE),
  ('MSI-010', 'Cappuccino WS', 'Beverage Stock', 'pcs', 0.000, 0.000, TRUE),
  ('MSI-011', 'Caramel Latte NS', 'Beverage Stock', 'pcs', 0.000, 0.000, TRUE),
  ('MSI-012', 'Caramel Latte WS', 'Beverage Stock', 'pcs', 0.000, 0.000, TRUE),
  ('MSI-013', 'Hazelnut NS', 'Beverage Stock', 'pcs', 0.000, 0.000, TRUE),
  ('MSI-014', 'Hazelnut WS', 'Beverage Stock', 'pcs', 0.000, 0.000, TRUE),
  ('MSI-015', 'Vanilla Latte NS', 'Beverage Stock', 'pcs', 0.000, 0.000, TRUE),
  ('MSI-016', 'Vanilla Latte WS', 'Beverage Stock', 'pcs', 0.000, 0.000, TRUE),
  ('MSI-017', 'Almond Latte NS', 'Beverage Stock', 'pcs', 0.000, 0.000, TRUE),
  ('MSI-018', 'Almond Latte WS', 'Beverage Stock', 'pcs', 0.000, 0.000, TRUE),
  ('MSI-019', 'Americano', 'Beverage Stock', 'pcs', 0.000, 0.000, TRUE),
  ('MSI-020', 'Teh Tarik', 'Beverage Stock', 'pcs', 0.000, 0.000, TRUE),
  ('MSI-021', 'Coklat', 'Beverage Stock', 'pcs', 0.000, 0.000, TRUE),
  ('MSI-022', 'Sugar Ice', 'Beverage Stock', 'pcs', 0.000, 0.000, TRUE),
  ('MSI-023', 'Sugar Hot', 'Beverage Stock', 'pcs', 0.000, 0.000, TRUE),
  ('MSI-024', 'Mie Goreng', 'Food Stock', 'pcs', 0.000, 0.000, TRUE),
  ('MSI-025', 'Mie Kuah', 'Food Stock', 'pcs', 0.000, 0.000, TRUE),
  ('MSI-026', 'Telur', 'Food Stock', 'pcs', 0.000, 0.000, TRUE),
  ('MSI-027', 'C. Spicy', 'Food Stock', 'pcs', 0.000, 0.000, TRUE),
  ('MSI-028', 'C. Bulgogi', 'Food Stock', 'pcs', 0.000, 0.000, TRUE),
  ('MSI-029', 'B. Bulgogi', 'Food Stock', 'pcs', 0.000, 0.000, TRUE),
  ('MSI-030', 'Otak-otak', 'Food Stock', 'pcs', 0.000, 0.000, TRUE),
  ('MSI-031', 'Cireng', 'Food Stock', 'pcs', 0.000, 0.000, TRUE),
  ('MSI-032', 'French Fries', 'Food Stock', 'pcs', 0.000, 0.000, TRUE),
  ('MSI-033', 'Dimsum', 'Food Stock', 'pcs', 0.000, 0.000, TRUE),
  ('MSI-034', 'Dimsum Rawit', 'Food Stock', 'pcs', 0.000, 0.000, TRUE),
  ('MSI-035', 'Dimsum Plamboyan', 'Food Stock', 'pcs', 0.000, 0.000, TRUE),
  ('MSI-036', 'Mini Pao', 'Food Stock', 'pcs', 0.000, 0.000, TRUE),
  ('MSI-037', 'Iced Caramel Latte', 'Ready Product', 'pcs', 0.000, 0.000, TRUE),
  ('MSI-038', 'Iced Hazelnut', 'Ready Product', 'pcs', 0.000, 0.000, TRUE),
  ('MSI-039', 'Iced Almond Latte', 'Ready Product', 'pcs', 0.000, 0.000, TRUE),
  ('MSI-040', 'Iced Vanilla Latte', 'Ready Product', 'pcs', 0.000, 0.000, TRUE),
  ('MSI-041', 'Iced Cappuccino', 'Ready Product', 'pcs', 0.000, 0.000, TRUE),
  ('MSI-042', 'Iced Matcha Latte', 'Ready Product', 'pcs', 0.000, 0.000, TRUE),
  ('MSI-043', 'Iced Blue Senata', 'Ready Product', 'pcs', 0.000, 0.000, TRUE),
  ('MSI-044', 'Choco Cheesecake', 'Food Stock', 'pcs', 0.000, 0.000, TRUE),
  ('MSI-045', 'Sambal Terasi', 'Food Stock', 'pcs', 0.000, 0.000, TRUE),
  ('MSI-046', 'Oishi Sponge', 'Snack Stock', 'pcs', 0.000, 0.000, TRUE),
  ('MSI-047', 'Tango Vanilla', 'Snack Stock', 'pcs', 0.000, 0.000, TRUE),
  ('MSI-048', 'Qtela Balado', 'Snack Stock', 'pcs', 0.000, 0.000, TRUE),
  ('MSI-049', 'Chitato', 'Snack Stock', 'pcs', 0.000, 0.000, TRUE)
ON DUPLICATE KEY UPDATE
  name = VALUES(name), category = VALUES(category), unit = VALUES(unit),
  minimum_stock = VALUES(minimum_stock), variance_tolerance = VALUES(variance_tolerance),
  is_active = VALUES(is_active);

UPDATE inventory_items
SET is_active = FALSE
WHERE code IN ('INV-001', 'INV-002', 'INV-003', 'INV-004');

-- User accounts are intentionally not seeded because passwords must be created
-- through a secure provisioning flow using Argon2id or bcrypt hashes.
