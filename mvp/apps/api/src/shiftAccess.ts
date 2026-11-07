import type { Shift } from './types.js';

const JAKARTA_OFFSET = '+07:00';
const ONE_MINUTE = 60_000;

export type ShiftAccessState = 'ACTIVE' | 'GRACE' | 'UPCOMING' | 'EXPIRED';

export interface ShiftAccess {
  shiftId: number;
  operationalDate: string;
  state: ShiftAccessState;
  canCreate: boolean;
  canEdit: boolean;
  canSubmit: boolean;
  isCurrentShift: boolean;
  startsAt: string;
  endsAt: string;
  submitOpensAt: string;
  closesAt: string;
  message: string;
}

interface ShiftInterval {
  shift: Shift;
  operationalDate: string;
  start: Date;
  end: Date;
  submitOpen: Date;
  close: Date;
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
    const actionable = shiftIntervals.find((interval) =>
      (now >= interval.start && now < interval.end) || (now >= interval.end && now <= interval.close),
    );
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
  const close = new Date(end.getTime() + shift.deadlineMinutes * ONE_MINUTE);
  return { shift, operationalDate, start, end, submitOpen, close };
}

function accessForInterval(interval: ShiftInterval, now: Date): ShiftAccess {
  const active = now >= interval.start && now < interval.end;
  const grace = now >= interval.end && now <= interval.close;
  const upcoming = now < interval.start;
  const state: ShiftAccessState = active ? 'ACTIVE' : grace ? 'GRACE' : upcoming ? 'UPCOMING' : 'EXPIRED';
  const canSubmit = grace || (active && now >= interval.submitOpen);
  const canWork = active || grace;

  let message = 'Batas input shift ini sudah lewat. Hubungi Management jika perlu koreksi.';
  if (state === 'UPCOMING') message = `Belum dapat diinput. Shift dimulai ${formatJakartaTime(interval.start)} WIB.`;
  if (state === 'ACTIVE' && !canSubmit) message = `Shift sedang berjalan. Draft dapat diisi; submit dibuka ${formatJakartaTime(interval.submitOpen)} WIB.`;
  if (state === 'ACTIVE' && canSubmit) message = `Shift sedang berjalan dan sudah memasuki jendela submit.`;
  if (state === 'GRACE') message = `Masa tenggang setelah shift berakhir. Tutup input ${formatJakartaTime(interval.close)} WIB.`;

  return {
    shiftId: interval.shift.id,
    operationalDate: interval.operationalDate,
    state,
    canCreate: canWork,
    canEdit: canWork,
    canSubmit,
    isCurrentShift: active,
    startsAt: interval.start.toISOString(),
    endsAt: interval.end.toISOString(),
    submitOpensAt: interval.submitOpen.toISOString(),
    closesAt: interval.close.toISOString(),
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

