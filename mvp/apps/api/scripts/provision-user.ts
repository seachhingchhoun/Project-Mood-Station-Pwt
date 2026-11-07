import bcrypt from 'bcryptjs';
import { randomBytes } from 'node:crypto';
import mysql, { type RowDataPacket } from 'mysql2/promise';
import { loadWorkspaceEnvironment } from './environment.js';

loadWorkspaceEnvironment();

const mysqlUrl = process.env.MYSQL_URL;
const fullName = process.env.PROVISION_NAME?.trim();
const email = process.env.PROVISION_EMAIL?.trim().toLowerCase();
const suppliedPassword = process.env.PROVISION_PASSWORD?.trim();
const password = suppliedPassword || `${randomBytes(12).toString('base64url')}!Aa9`;
const role = process.env.PROVISION_ROLE?.trim().toUpperCase();

if (!mysqlUrl) throw new Error('MYSQL_URL wajib diisi.');
if (!fullName || !email || !role) {
  throw new Error('Isi PROVISION_NAME, PROVISION_EMAIL, dan PROVISION_ROLE melalui environment variable.');
}
if (!['STAFF', 'MANAGEMENT'].includes(role)) throw new Error('PROVISION_ROLE hanya boleh STAFF atau MANAGEMENT.');
if (password.length < 10) throw new Error('Password provisioning minimal 10 karakter.');

const connection = await mysql.createConnection(mysqlUrl);
try {
  const [roles] = await connection.query<RowDataPacket[]>('SELECT id FROM roles WHERE code = ? LIMIT 1', [role]);
  if (!roles[0]) throw new Error(`Role ${role} belum tersedia. Jalankan db:setup terlebih dahulu.`);
  const passwordHash = await bcrypt.hash(password, 12);
  await connection.execute(
    `INSERT INTO users (role_id, full_name, username, email, password_hash, is_active, must_change_password)
     VALUES (?, ?, ?, ?, ?, TRUE, TRUE)
     ON DUPLICATE KEY UPDATE role_id = VALUES(role_id), full_name = VALUES(full_name),
       password_hash = VALUES(password_hash), is_active = TRUE, must_change_password = TRUE`,
    [roles[0].id, fullName, email, email, passwordHash],
  );
  console.log(`Akun ${role} untuk ${email} berhasil diprovisikan.`);
  console.log(`PASSWORD SEMENTARA (tampilkan satu kali): ${password}`);
  console.log('Pengguna wajib mengganti password saat login pertama.');
} finally {
  await connection.end();
}
