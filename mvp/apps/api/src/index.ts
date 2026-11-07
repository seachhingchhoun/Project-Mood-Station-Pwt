import { loadWorkspaceEnvironment } from './environment.js';

loadWorkspaceEnvironment();

// dataStore memilih implementasi saat modul dimuat, jadi environment workspace
// harus dibaca lebih dahulu sebelum app dan store di-import.
const [{ createApp }, { store }] = await Promise.all([
  import('./app.js'),
  import('./dataStore.js'),
]);

const port = Number(process.env.PORT || 4000);
await store.initialize();
const server = createApp().listen(port, '127.0.0.1', () => {
  console.log(`Mood Station API ready at http://127.0.0.1:${port} (${process.env.DB_MODE || 'memory'} mode)`);
});
server.ref();

const shutdown = () => server.close(async () => {
  await store.close();
  process.exit(0);
});
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

