import path from 'node:path';
import dotenv from 'dotenv';
import mysql from 'mysql2/promise';

dotenv.config({ path: path.resolve(import.meta.dirname, '..', '.env'), quiet: true });
if (!process.env.MYSQL_URL) throw new Error('MYSQL_URL tidak ditemukan.');

const connection = await mysql.createConnection(process.env.MYSQL_URL);
try {
  const [[master]] = await connection.query(`
    SELECT
      SUM(code LIKE 'MSM-%' AND is_active = TRUE) AS active_menus,
      (SELECT SUM(code LIKE 'MSI-%' AND is_active = TRUE) FROM inventory_items) AS active_inventory,
      SUM(code IN ('COF-001','COF-002','NON-001','TEA-001','FOD-001') AND is_active = FALSE) AS inactive_demo_menus,
      (SELECT SUM(code IN ('INV-001','INV-002','INV-003','INV-004') AND is_active = FALSE) FROM inventory_items) AS inactive_demo_inventory
    FROM menu_items
  `);
  const [[sales]] = await connection.query(`
    SELECT COUNT(*) AS line_count, SUM(qty_sold) AS total_qty,
           SUM(line_sales_total) AS total_sales, SUM(line_commission_total) AS total_commission
    FROM sales_report_lines line
    JOIN shift_reports report ON report.id = line.shift_report_id
    WHERE report.report_no = 'IMP-SLS-20260920-01'
  `);
  const [[inventory]] = await connection.query(`
    SELECT COUNT(*) AS line_count,
           SUM(ABS(variance_qty) > variance_tolerance_snapshot) AS variance_count
    FROM inventory_report_lines line
    JOIN shift_reports report ON report.id = line.shift_report_id
    WHERE report.report_no = 'IMP-INV-20260917-01'
  `);
  const [[archive]] = await connection.query(`
    SELECT
      (SELECT COUNT(*) FROM shift_reports WHERE report_no IN ('IMP-INV-20260917-01','IMP-SLS-20260920-01')) AS report_count,
      (SELECT COUNT(*) FROM report_flags flag JOIN shift_reports report ON report.id = flag.shift_report_id
       WHERE report.report_no IN ('IMP-INV-20260917-01','IMP-SLS-20260920-01')) AS flag_count,
      (SELECT COUNT(*) FROM v_latest_inventory_position WHERE item_code_snapshot LIKE 'MSI-%') AS latest_positions,
      (SELECT COUNT(*) FROM users WHERE username = 'partner-paper-import' AND is_active = FALSE) AS inactive_import_user
  `);

  const actual = {
    activeMenus: Number(master.active_menus), activeInventory: Number(master.active_inventory),
    inactiveDemoMenus: Number(master.inactive_demo_menus), inactiveDemoInventory: Number(master.inactive_demo_inventory),
    salesLines: Number(sales.line_count), totalQty: Number(sales.total_qty), totalSales: Number(sales.total_sales),
    totalCommission: Number(sales.total_commission), inventoryLines: Number(inventory.line_count),
    varianceCount: Number(inventory.variance_count), reportCount: Number(archive.report_count),
    flagCount: Number(archive.flag_count), latestPositions: Number(archive.latest_positions),
    inactiveImportUser: Number(archive.inactive_import_user),
  };
  const expected = {
    activeMenus: 28, activeInventory: 49, inactiveDemoMenus: 5, inactiveDemoInventory: 4,
    salesLines: 28, totalQty: 98, totalSales: 1154000, totalCommission: 49000,
    inventoryLines: 49, varianceCount: 8, reportCount: 2, flagCount: 9,
    latestPositions: 49, inactiveImportUser: 1,
  };
  for (const [key, value] of Object.entries(expected)) {
    if (actual[key] !== value) throw new Error(`Verifikasi ${key} gagal: expected ${value}, actual ${actual[key]}`);
  }
  console.log(JSON.stringify({ status: 'ok', ...actual }, null, 2));
} finally {
  await connection.end();
}
