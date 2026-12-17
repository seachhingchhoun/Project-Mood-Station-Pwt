export const ACCOUNTS = {
  staff: { email: 'staff@moodstation.local', password: 'Staff123!' },
  management: { email: 'management@moodstation.local', password: 'Manage123!' },
};

// Tanggal acak 2030–2098: test tidak bergantung pada jam komputer dan tidak memakai shift yang sama.
const randomDemo = (time) => {
  const day = new Date(Date.UTC(2030, 0, 1) + Cypress._.random(0, 25000) * 86_400_000);
  return `${day.toISOString().slice(0, 10)}T${time}:00+07:00`;
};
/** 16.45 WIB pada tahun 2100–2199, lebih baru dari semua tanggal test lain agar laporan selalu masuk 8 laporan terbaru di dashboard staff. */
export const randomDemoFarFuture = () => {
  const day = new Date(Date.UTC(2100, 0, 1) + Cypress._.random(0, 36000) * 86_400_000);
  return `${day.toISOString().slice(0, 10)}T16:45:00+07:00`;
};
/** 16.45 WIB: shift Pagi (08.00–17.00) aktif dan jendela kirim sudah dibuka. */
export const randomDemoNow = () => randomDemo('16:45');
/** 10.00 WIB: shift Pagi aktif tetapi belum bisa dikirim. */
export const randomDemoMorning = () => randomDemo('10:00');
/** 19.00 WIB: shift Pagi sudah berakhir, jadi laporannya sudah terkirim otomatis. */
export const randomDemoLate = () => randomDemo('19:00');

export const demoDate = (demoNow) => demoNow.slice(0, 10);
export const atTime = (demoNow, time) => `${demoDate(demoNow)}T${time}:00+07:00`;
export const addDays = (demoNow, days) => {
  const date = new Date(`${demoDate(demoNow)}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return `${date.toISOString().slice(0, 10)}${demoNow.slice(10)}`;
};
export const uniqueId = () => `${Date.now()}${Cypress._.random(100, 999)}`;

/** Isian stok keluar untuk seluruh barang; `quantities` berisi { idBarang: qty }. */
export const stockOut = (report, quantities = {}) =>
  report.inventory.map(({ inventoryItemId }) => ({ inventoryItemId, outgoingQty: quantities[inventoryItemId] ?? 0 }));
