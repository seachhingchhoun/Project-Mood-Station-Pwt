import { describe, expect, it } from 'vitest';
import { accessForReport, buildShiftAccess } from '../src/shiftAccess.js';
import type { Shift } from '../src/types.js';

const shifts: Shift[] = [
  { id: 1, code: 'SHIFT_1', name: 'Pagi', startTime: '07:00', endTime: '15:00', crossesMidnight: false, deadlineMinutes: 60 },
  { id: 2, code: 'SHIFT_2', name: 'Sore', startTime: '15:00', endTime: '23:00', crossesMidnight: false, deadlineMinutes: 60 },
  { id: 3, code: 'SHIFT_3', name: 'Malam', startTime: '23:00', endTime: '07:00', crossesMidnight: true, deadlineMinutes: 60 },
];

const at = (value: string) => buildShiftAccess(shifts, new Date(value));

describe('automatic shift access in Asia/Jakarta', () => {
  it('allows only the active afternoon shift after the morning grace ends', () => {
    const result = at('2026-11-04T16:01:00+07:00');
    expect(result.contextOperationalDate).toBe('2026-11-04');
    expect(result.availability.map((item) => item.access.state)).toEqual(['EXPIRED', 'ACTIVE', 'UPCOMING']);
    expect(result.availability[1].access.canEdit).toBe(true);
    expect(result.availability[1].access.canSubmit).toBe(false);
  });

  it('opens submit 30 minutes before shift end', () => {
    const result = at('2026-11-04T22:45:00+07:00');
    expect(result.availability[1].access.state).toBe('ACTIVE');
    expect(result.availability[1].access.canSubmit).toBe(true);
  });

  it('keeps the previous shift in grace while the night shift is active', () => {
    const result = at('2026-11-04T23:20:00+07:00');
    expect(result.availability[1].access.state).toBe('GRACE');
    expect(result.availability[1].access.canSubmit).toBe(true);
    expect(result.availability[2].access.state).toBe('ACTIVE');
    expect(result.availability[2].access.canSubmit).toBe(false);
  });

  it('uses the night shift start date as operational date', () => {
    const result = at('2026-11-05T06:45:00+07:00');
    expect(result.contextOperationalDate).toBe('2026-11-04');
    expect(result.availability[2].access.operationalDate).toBe('2026-11-04');
    expect(result.availability[2].access.canSubmit).toBe(true);
  });

  it('expires the night report after the grace period', () => {
    const access = accessForReport(shifts, 3, '2026-11-04', new Date('2026-11-05T08:01:00+07:00'));
    expect(access.state).toBe('EXPIRED');
    expect(access.canEdit).toBe(false);
    expect(access.canSubmit).toBe(false);
  });
});
