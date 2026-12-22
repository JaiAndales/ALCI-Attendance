import { randomUUID } from 'node:crypto';
import { config } from '../config/env.js';

export type SmsPayload = { to: string; body: string };
export type SmsSendResult = { providerMessageId: string };

export class SmsProviderError extends Error {
  constructor(message: string, readonly retryAllowed: boolean) {
    super(message);
    this.name = 'SmsProviderError';
  }
}

export interface SmsProvider {
  readonly name: string;
  send(payload: SmsPayload): Promise<SmsSendResult>;
}

class DisabledSmsProvider implements SmsProvider {
  readonly name = 'disabled';
  async send(): Promise<SmsSendResult> {
    throw new SmsProviderError('No SMS provider is configured. Add provider settings before retrying.', true);
  }
}

class MockSmsProvider implements SmsProvider {
  readonly name = 'mock';
  async send(): Promise<SmsSendResult> {
    return { providerMessageId: `mock-${randomUUID()}` };
  }
}

class TwilioSmsProvider implements SmsProvider {
  readonly name = 'twilio';
  async send(payload: SmsPayload): Promise<SmsSendResult> {
    const accountSid = config.smsAccountSid!;
    const auth = Buffer.from(`${accountSid}:${config.smsAuthToken!}`).toString('base64');
    const body = new URLSearchParams({ To: payload.to, From: config.smsFromNumber!, Body: payload.body });
    let response: Response;
    try {
      response = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(accountSid)}/Messages.json`, {
        method: 'POST',
        headers: { Authorization: `Basic ${auth}`, 'Content-Type': 'application/x-www-form-urlencoded' },
        body,
        signal: AbortSignal.timeout(8000),
      });
    } catch {
      throw new SmsProviderError('The SMS provider request timed out or the network was unavailable; delivery is uncertain.', false);
    }
    if (!response.ok) {
      throw new SmsProviderError(`The SMS provider rejected the request (HTTP ${response.status}).`, response.status >= 400 && response.status < 500);
    }
    const result = await response.json() as { sid?: string };
    if (typeof result.sid !== 'string' || !result.sid) {
      throw new SmsProviderError('The SMS provider response did not include a message reference; delivery is uncertain.', false);
    }
    return { providerMessageId: result.sid };
  }
}

export function getSmsProvider(): SmsProvider {
  if (config.smsProvider === 'mock') {
    if (config.isProduction) throw new SmsProviderError('The mock SMS provider cannot run in production.', false);
    return new MockSmsProvider();
  }
  if (config.smsProvider === 'twilio') return new TwilioSmsProvider();
  return new DisabledSmsProvider();
}
