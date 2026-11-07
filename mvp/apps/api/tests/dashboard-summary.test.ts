import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { store } from '../src/dataStore.js';

describe('compact management dashboard contract', () => {
  it('includes every configured shift and counts flagged reports without the preview limit', async () => {
    const app = createApp();
    const login = await request(app).post('/api/auth/login').send({ email: 'management@moodstation.local', password: 'Manage123!' });
    const orderBefore = store.reports.map((report) => report.id);
    const response = await request(app).get('/api/dashboard/management').set('Authorization', `Bearer ${login.body.token}`);
    expect(response.status).toBe(200);
    expect(response.body.todayShifts.map((shift: { id: number }) => shift.id)).toEqual(store.shifts.map((shift) => shift.id));
    const flagged = store.reports.filter((report) => report.status === 'RECORDED' && report.flags.some((flag) => !flag.isResolved));
    expect(response.body.flaggedReportCount).toBe(flagged.length);
    expect(response.body.attentionReports).toHaveLength(Math.min(flagged.length, 5));
    for (const entry of response.body.attentionReports) {
      const report = flagged.find((report) => report.id === entry.id)!;
      expect(entry.flagCount).toBe(report.flags.filter((flag) => !flag.isResolved).length);
    }
    for (const shift of response.body.todayShifts) {
      if (shift.report) {
        expect(shift.report.operationalDate).toBe(response.body.today.operationalDate);
        expect(shift.report.shiftId).toBe(shift.id);
        expect(shift.report.status).not.toBe('CANCELLED');
      }
    }
    expect(store.reports.map((report) => report.id)).toEqual(orderBefore);
  });
});
