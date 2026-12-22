import { describe, expect, it } from 'vitest';
import { formatStudentCode } from './student-id.js';

describe('student ID formatting', () => {
  it('formats IDs using the school year end and padded sequence', () => {
    expect(formatStudentCode(2027, 1)).toBe('ALCI-2027-0001');
    expect(formatStudentCode(2027, 28)).toBe('ALCI-2027-0028');
    expect(formatStudentCode(2027, 10000)).toBe('ALCI-2027-10000');
  });
  it('rejects invalid years and sequence numbers', () => {
    expect(() => formatStudentCode(999, 1)).toThrow(RangeError);
    expect(() => formatStudentCode(2027, 0)).toThrow(RangeError);
  });
});
