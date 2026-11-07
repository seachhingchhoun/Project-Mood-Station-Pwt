import { MySqlStore } from './mysqlStore.js';
import { DemoStore, toJakartaDate } from './store.js';

const mode = process.env.DB_MODE || 'memory';
const mysqlUrl = process.env.MYSQL_URL;

if (mode === 'mysql' && !mysqlUrl) {
  throw new Error('MYSQL_URL wajib diisi ketika DB_MODE=mysql.');
}

export const store: DemoStore = mode === 'mysql' ? new MySqlStore(mysqlUrl!) : new DemoStore();
export { toJakartaDate };
