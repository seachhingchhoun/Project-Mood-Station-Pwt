import type { Shift } from './types.js';

const JAKARTA_OFFSET = '+07:00';
const ONE_MINUTE = 60_000;

export type ShiftAccessState = 'ACTIVE' | 'UPCOMING' | 'EXPIRED';

export interface ShiftAccess {
  shiftId: number;
  operationalDate: string;
  state: ShiftAccessState;
  canCreate: boolean;
  canEdit: boolean;
  canSubmit: boolean;
  isCurrentShift: boolean;
  serverNow: string;
  startsAt: string;
  endsAt: string;
  submitOpensAt: string;
  message: string;
}

interface ShiftInterval {
  shift: Shift;
  operationalDate: string;
  start: Date;
  end: Date;
  submitOpen: Date;
}

export interface ShiftAccessResult {
  serverNow: string;
  contextOperationalDate: string;
  submitLeadMinutes: number;
  availability: Array<{ shift: Shift; access: ShiftAccess }>;
}

export function buildShiftAccess(
  shifts: Shift[],
  now = new Date(),
  submitLeadMinutes = 30,
): ShiftAccessResult {
  const today = jakartaDate(now);
  const dates = [addJakartaDays(today, -1), today, addJakartaDays(today, 1)];
  const intervals = dates.flatMap((date) => shifts.map((shift) => buildInterval(shift, date, submitLeadMinutes)));
  const activeInterval = intervals.find((interval) => now >= interval.start && now < interval.end);
  const contextOperationalDate = activeInterval?.operationalDate ?? today;

  const availability = shifts.map((shift) => {
    const shiftIntervals = intervals.filter((interval) => interval.shift.id === shift.id);
    const actionable = shiftIntervals.find((interval) => now >= interval.start && now < interval.end);
    const candidate = actionable
      ?? shiftIntervals.find((interval) => interval.operationalDate === contextOperationalDate)
      ?? buildInterval(shift, contextOperationalDate, submitLeadMinutes);
    return { shift, access: accessForInterval(candidate, now) };
  });

  return {
    serverNow: now.toISOString(),
    contextOperationalDate,
    submitLeadMinutes,
    availability,
  };
}

/** Shift yang berakhir setelah `since` sampai `now`, urut dari yang paling lama berakhir. */
export function findEndedShifts(shifts: Shift[], since: Date, now: Date) {
  const ended: Array<{ shiftId: number; operationalDate: string; endsAt: Date }> = [];
  // Mulai sehari lebih awal karena shift dapat melewati tengah malam.
  for (let date = addJakartaDays(jakartaDate(since), -1); date <= jakartaDate(now); date = addJakartaDays(date, 1)) {
    for (const shift of shifts) {
      const { end } = buildInterval(shift, date, 0);
      if (end > since && end <= now) ended.push({ shiftId: shift.id, operationalDate: date, endsAt: end });
    }
  }
  return ended.sort((a, b) => a.endsAt.getTime() - b.endsAt.getTime());
}

export function accessForReport(
  shifts: Shift[],
  shiftId: number,
  operationalDate: string,
  now = new Date(),
  submitLeadMinutes = 30,
) {
  const shift = shifts.find((candidate) => candidate.id === shiftId);
  if (!shift) throw new Error('Konfigurasi shift tidak ditemukan.');
  return accessForInterval(buildInterval(shift, operationalDate, submitLeadMinutes), now);
}

export function resolveRequestTime(headerValue?: string) {
  if (headerValue && (process.env.NODE_ENV === 'test' || process.env.DB_MODE === 'memory')) {
    const parsed = new Date(headerValue);
    if (!Number.isNaN(parsed.getTime())) return parsed;
  }
  return new Date();
}

function buildInterval(shift: Shift, operationalDate: string, submitLeadMinutes: number): ShiftInterval {
  const start = jakartaInstant(operationalDate, shift.startTime);
  const endDate = shift.crossesMidnight ? addJakartaDays(operationalDate, 1) : operationalDate;
  const end = jakartaInstant(endDate, shift.endTime);
  const submitOpen = new Date(end.getTime() - submitLeadMinutes * ONE_MINUTE);
  return { shift, operationalDate, start, end, submitOpen };
}

function accessForInterval(interval: ShiftInterval, now: Date): ShiftAccess {
  const active = now >= interval.start && now < interval.end;
  const upcoming = now < interval.start;
  const state: ShiftAccessState = active ? 'ACTIVE' : upcoming ? 'UPCOMING' : 'EXPIRED';
  const canSubmit = active && now >= interval.submitOpen;

  let message = 'Shift sudah berakhir dan laporannya dikirim otomatis. Hubungi Management jika perlu koreksi.';
  if (state === 'UPCOMING') message = `Belum dapat diinput. Shift dimulai ${formatJakartaTime(interval.start)} WIB.`;
  if (state === 'ACTIVE' && !canSubmit) message = `Shift sedang berjalan. Draft dapat diisi; submit dibuka ${formatJakartaTime(interval.submitOpen)} WIB.`;
  if (state === 'ACTIVE' && canSubmit) message = `Shift sedang berjalan dan sudah memasuki jendela submit.`;
  return {
    shiftId: interval.shift.id,
    operationalDate: interval.operationalDate,
    state,
    canCreate: active,
    canEdit: active,
    canSubmit,
    isCurrentShift: active,
    serverNow: now.toISOString(),
    startsAt: interval.start.toISOString(),
    endsAt: interval.end.toISOString(),
    submitOpensAt: interval.submitOpen.toISOString(),
    message,
  };
}

function jakartaDate(date: Date) {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Jakarta', year: 'numeric', month: '2-digit', day: '2-digit',
  }).format(date);
}

function jakartaInstant(date: string, time: string) {
  return new Date(`${date}T${time}:00${JAKARTA_OFFSET}`);
}

function addJakartaDays(date: string, amount: number) {
  const value = jakartaInstant(date, '12:00');
  value.setUTCDate(value.getUTCDate() + amount);
  return jakartaDate(value);
}

function formatJakartaTime(date: Date) {
  return new Intl.DateTimeFormat('id-ID', {
    timeZone: 'Asia/Jakarta', hour: '2-digit', minute: '2-digit', hour12: false,
  }).format(date);
}

