import { createHash, createHmac } from 'node:crypto';

export function deriveQrToken(studentId: string, nonce: Buffer, secret: string) {
  return createHmac('sha256', secret).update(studentId).update(nonce).digest('base64url');
}

export function hashQrToken(token: string) {
  return createHash('sha256').update(token).digest('hex');
}
