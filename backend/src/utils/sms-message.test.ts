import { describe, expect, it } from 'vitest';
import { buildAttendanceSmsMessage } from './sms-message.js';

describe('attendance SMS text', () => {
  it('uses the committed time-in timestamp in Manila date and 12-hour format', () => {
    expect(buildAttendanceSmsMessage({ studentName: 'Sample Student', notificationType: 'TIME_IN', occurredAt: '2026-12-21T00:35:00.000Z' }))
      .toBe('ALCI CONNECT: Good day! Your child, Sample Student, has successfully recorded TIME-IN at ALCI on 12-21-2026 at 08:35 AM.');
  });
  it('builds a time-out notification from the time-out timestamp', () => {
    expect(buildAttendanceSmsMessage({ studentName: 'Sample Student', notificationType: 'TIME_OUT', occurredAt: '2026-12-21T09:10:00.000Z' }))
      .toBe('ALCI CONNECT: Your child, Sample Student, has successfully recorded TIME-OUT at ALCI on 12-21-2026 at 05:10 PM.');
  });
});
