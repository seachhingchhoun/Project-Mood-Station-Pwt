import fsSync from 'node:fs';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import mysql, { type Connection } from 'mysql2/promise';
import { splitSqlStatements } from '../src/sqlScript.js';
import { loadWorkspaceEnvironment } from './environment.js';

loadWorkspaceEnvironment();

const mysqlUrl = process.env.MYSQL_URL;
if (!mysqlUrl) throw new Error('MYSQL_URL belum diisi. Salin konfigurasi dari .env.example.');

const parsed = new URL(mysqlUrl);
const databaseName = parsed.pathname.replace(/^\//, '');
if (!/^[a-zA-Z0-9_]+$/.test(databaseName)) throw new Error('Nama database pada MYSQL_URL tidak valid.');
if (databaseName !== 'mood_station_reporting') throw new Error('Schema saat ini menggunakan database mood_station_reporting.');
parsed.pathname = '/';

const workspaceRoot = findWorkspaceRoot(path.dirname(fileURLToPath(import.meta.url)));
const schemaPath = path.join(workspaceRoot, 'database', 'schema.sql');
const seedPath = path.join(workspaceRoot, 'database', 'seed.sql');
const migrations = [
  { version: '001_initial_schema', filePath: schemaPath },
  { version: '002_sales_qty_integer', filePath: path.join(workspaceRoot, 'database', 'migrations', '002_sales_qty_integer.sql') },
  { version: '003_users_force_password_change', filePath: path.join(workspaceRoot, 'database', 'migrations', '003_users_force_password_change.sql') },
  { version: '004_partner_paper_reports', filePath: path.join(workspaceRoot, 'database', 'migrations', '004_partner_paper_reports.sql') },
  { version: '005_beverage_monthly_sales', filePath: path.join(workspaceRoot, 'database', 'migrations', '005_beverage_monthly_sales.sql') },
  { version: '006_late_submission', filePath: path.join(workspaceRoot, 'database', 'migrations', '006_late_submission.sql') },
  { version: '007_shift_schedule', filePath: path.join(workspaceRoot, 'database', 'migrations', '007_shift_schedule.sql') },
];
const connection = await mysql.createConnection(parsed.toString()).catch((error: NodeJS.ErrnoException) => {
  if (error.code !== 'ECONNREFUSED') throw error;
  throw new Error(`MySQL belum berjalan di ${parsed.hostname}:${parsed.port || 3306}. Nyalakan MySQL (misalnya lewat XAMPP Control Panel), lalu ulangi perintah ini.`);
});

try {
  await connection.query(`CREATE DATABASE IF NOT EXISTS \`${databaseName}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`);
  await connection.query(`USE \`${databaseName}\``);
  await connection.query(`CREATE TABLE IF NOT EXISTS schema_migrations (
    version VARCHAR(80) NOT NULL PRIMARY KEY,
    applied_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
  ) ENGINE=InnoDB`);
  for (const migration of migrations) {
    const [rows] = await connection.query<mysql.RowDataPacket[]>('SELECT version FROM schema_migrations WHERE version = ?', [migration.version]);
    if (rows.length > 0) {
      console.log(`Migration ${migration.version} sudah pernah diterapkan; dilewati.`);
      continue;
    }
    await executeSqlFile(connection, migration.filePath);
    await connection.query(`USE \`${databaseName}\``);
    await connection.execute('INSERT INTO schema_migrations (version) VALUES (?)', [migration.version]);
    console.log(`Migration ${migration.version} berhasil diterapkan.`);
  }
  await executeSqlFile(connection, seedPath);
  console.log('Seed konfigurasi, shift, menu, dan inventory berhasil disinkronkan.');
} finally {
  await connection.end();
}

async function executeSqlFile(connection: Connection, filePath: string) {
  const sql = await fs.readFile(filePath, 'utf8');
  for (const statement of splitSqlStatements(sql)) await connection.query(statement);
}

function findWorkspaceRoot(start: string) {
  let current = path.resolve(start);
  while (true) {
    if (fsSync.existsSync(path.join(current, 'database', 'schema.sql'))) return current;
    const parent = path.dirname(current);
    if (parent === current) throw new Error('Workspace root dengan database/schema.sql tidak ditemukan.');
    current = parent;
  }
}
