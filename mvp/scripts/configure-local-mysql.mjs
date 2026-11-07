import { randomBytes } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const scriptDirectory = path.dirname(fileURLToPath(import.meta.url));
const projectRoot = path.resolve(scriptDirectory, '..');
const envPath = path.join(projectRoot, '.env');
const mysqlExecutable = 'C:\\Program Files\\MySQL\\MySQL Server 8.4\\bin\\mysql.exe';
const loginPath = process.env.MYSQL_ADMIN_LOGIN_PATH || 'moodstation-root';
const databaseName = 'mood_station_reporting';
const applicationUser = 'mood_station_app';

if (!fs.existsSync(mysqlExecutable)) throw new Error(`MySQL client tidak ditemukan: ${mysqlExecutable}`);
if (fs.existsSync(envPath) && !process.argv.includes('--force')) {
  throw new Error(`File ${envPath} sudah ada. Gunakan --force hanya jika memang ingin merotasi kredensial lokal.`);
}

const overwrite = process.argv.includes('--force');
const databasePassword = randomBytes(32).toString('base64url');
const jwtSecret = randomBytes(48).toString('base64url');
const sql = `
CREATE DATABASE IF NOT EXISTS ${databaseName}
  CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE USER IF NOT EXISTS '${applicationUser}'@'127.0.0.1' IDENTIFIED BY '${databasePassword}';
ALTER USER '${applicationUser}'@'127.0.0.1' IDENTIFIED BY '${databasePassword}';
GRANT ALL PRIVILEGES ON ${databaseName}.* TO '${applicationUser}'@'127.0.0.1';
FLUSH PRIVILEGES;
`;

const result = spawnSync(mysqlExecutable, [`--login-path=${loginPath}`, '--protocol=TCP'], {
  input: sql,
  encoding: 'utf8',
  windowsHide: true,
});

if (result.status !== 0) {
  throw new Error(`Konfigurasi user/database gagal: ${result.stderr || result.stdout || `exit ${result.status}`}`);
}

const env = [
  'PORT=4000',
  'WEB_ORIGIN=http://127.0.0.1:5173',
  `JWT_SECRET=${jwtSecret}`,
  'DB_MODE=mysql',
  `MYSQL_URL=mysql://${applicationUser}:${databasePassword}@127.0.0.1:3306/${databaseName}`,
  '',
].join('\n');

fs.writeFileSync(envPath, env, { encoding: 'utf8', flag: overwrite ? 'w' : 'wx' });
console.log(`Database ${databaseName}, user aplikasi, dan .env lokal berhasil dibuat.`);
console.log('Password database dan JWT secret disimpan hanya di .env serta tidak dicetak.');
