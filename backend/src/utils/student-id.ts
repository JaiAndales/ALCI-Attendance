export function formatStudentCode(schoolYearEnd: number, sequence: number) {
  if (!Number.isInteger(schoolYearEnd) || schoolYearEnd < 2000 || schoolYearEnd > 9999) throw new RangeError('School year end must be a four-digit year.');
  if (!Number.isSafeInteger(sequence) || sequence < 1) throw new RangeError('Student ID sequence must be a positive integer.');
  return `ALCI-${schoolYearEnd}-${String(sequence).padStart(4, '0')}`;
}
