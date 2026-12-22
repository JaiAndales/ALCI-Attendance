import { describe, expect, it } from 'vitest';
import { studentInputSchema } from './student.js';

const validStudent = {
  firstName: 'Sample', lastName: 'Student', sex: 'unspecified',
  gradeLevelId: '10000000-0000-4000-8000-000000000001',
  sectionName: 'A', schoolYearId: '20000000-0000-4000-8000-000000000001',
  guardianName: 'Sample Guardian', guardianContactNumber: '+63 912 345 6789',
};

describe('student input validation', () => {
  it('accepts required profile fields and normalized optional fields', () => {
    const result = studentInputSchema.parse({ ...validStudent, middleName: '  ', address: '' });
    expect(result.middleName).toBeNull();
    expect(result.address).toBeNull();
    expect(result.guardianContactNumber).toBe('+639123456789');
    expect(result.guardianSmsEnabled).toBe(false);
  });
  it('accepts a missing guardian number and normalizes local Philippine numbers', () => {
    expect(studentInputSchema.parse({ ...validStudent, guardianContactNumber: '0917 123 4567' }).guardianContactNumber).toBe('+639171234567');
    expect(studentInputSchema.parse({ ...validStudent, guardianContactNumber: null }).guardianContactNumber).toBeNull();
  });
  it('rejects an invalid contact number and future birth date', () => {
    expect(studentInputSchema.safeParse({ ...validStudent, guardianContactNumber: 'not a phone' }).success).toBe(false);
    expect(studentInputSchema.safeParse({ ...validStudent, dateOfBirth: '2999-01-01' }).success).toBe(false);
  });
});
