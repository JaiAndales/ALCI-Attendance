import { describe, expect, it } from 'vitest';
import { randomBytes } from 'node:crypto';
import { deriveQrToken, hashQrToken } from './qr-token.js';

describe('QR token handling', () => {
  it('derives a random-looking token without embedding a student ID', () => {
    const studentId = '00000000-0000-4000-8000-000000000001';
    const first = deriveQrToken(studentId, randomBytes(32), 'test-only-secret-with-at-least-32-chars');
    const second = deriveQrToken(studentId, randomBytes(32), 'test-only-secret-with-at-least-32-chars');
    expect(first).not.toBe(second);
    expect(first).not.toContain(studentId);
    expect(first).toMatch(/^[A-Za-z0-9_-]{40,}$/);
  });

  it('stores a one-way hash of the opaque token', () => {
    const token = deriveQrToken('student-opaque-key', randomBytes(32), 'test-only-secret-with-at-least-32-chars');
    const hash = hashQrToken(token);
    expect(hash).not.toBe(token);
    expect(hash).toMatch(/^[a-f0-9]{64}$/);
  });
});
