import { describe, expect, it } from 'vitest';
import { normalizePhilippineMobile } from './philippine-phone.js';

describe('Philippine guardian phone normalization', () => {
  it('normalizes local and international mobile formats to E.164', () => {
    expect(normalizePhilippineMobile('0917 123 4567')).toBe('+639171234567');
    expect(normalizePhilippineMobile('+639171234567')).toBe('+639171234567');
    expect(normalizePhilippineMobile('639171234567')).toBe('+639171234567');
  });
  it('rejects landlines, malformed numbers, and non-Philippine numbers', () => {
    expect(normalizePhilippineMobile('02 8123 4567')).toBeNull();
    expect(normalizePhilippineMobile('+14155550123')).toBeNull();
    expect(normalizePhilippineMobile('0917123456')).toBeNull();
  });
});
