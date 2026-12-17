import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { randomBytes } from 'node:crypto';
import dotenv from 'dotenv';

const projectRoot = path.resolve(import.meta.dirname, '..');
dotenv.config({ path: path.join(projectRoot, '.env'), quiet: true });
if (!process.env.MYSQL_URL) throw new Error('MYSQL_URL tidak ditemukan di .env.');

const url = new URL(process.env.MYSQL_URL);
const database = url.pathname.replace(/^\//, '');
const candidates = [
  process.env.MYSQLDUMP_PATH,
  'C:\\Program Files\\MySQL\\MySQL Server 8.4\\bin\\mysqldump.exe',
  'C:\\xampp\\mysql\\bin\\mysqldump.exe',
].filter(Boolean);
const dumpExecutable = candidates.find((candidate) => fs.existsSync(candidate));
if (!dumpExecutable) throw new Error(`mysqldump tidak ditemukan. Isi MYSQLDUMP_PATH. Lokasi yang diperiksa: ${candidates.join(', ')}`);
// mysqldump bawaan XAMPP (MariaDB) tidak mengenal opsi GTID milik MySQL.
const isMariaDb = /mariadb/i.test(spawnSync(dumpExecutable, ['--version'], { encoding: 'utf8', windowsHide: true }).stdout);

const backupDirectory = path.join(projectRoot, 'backups');
fs.mkdirSync(backupDirectory, { recursive: true });
const timestamp = new Date().toISOString().replaceAll(':', '-').replace(/\.\d{3}Z$/, 'Z');
const outputPath = path.join(backupDirectory, `${database}-${timestamp}.sql`);
const defaultsPath = path.join(os.tmpdir(), `moodstation-mysql-${randomBytes(8).toString('hex')}.cnf`);
const defaults = `[client]\nuser=${decodeURIComponent(url.username)}\npassword=${decodeURIComponent(url.password)}\nhost=${url.hostname}\nport=${url.port || '3306'}\nprotocol=tcp\n`;

fs.writeFileSync(defaultsPath, defaults, { encoding: 'utf8', mode: 0o600, flag: 'wx' });
const output = fs.openSync(outputPath, 'wx');
try {
  const result = spawnSync(dumpExecutable, [
    `--defaults-extra-file=${defaultsPath}`,
    '--single-transaction', '--routines', '--triggers', '--no-tablespaces',
    ...(isMariaDb ? [] : ['--set-gtid-purged=OFF']), database,
  ], { stdio: ['ignore', output, 'pipe'], encoding: 'utf8', windowsHide: true });
  if (result.status !== 0) throw new Error(`Backup gagal: ${result.stderr || `exit ${result.status}`}`);
} catch (error) {
  fs.closeSync(output);
  fs.rmSync(outputPath, { force: true });
  throw error;
} finally {
  try { fs.closeSync(output); } catch {}
  fs.rmSync(defaultsPath, { force: true });
}

console.log(`Backup berhasil: ${outputPath}`);
