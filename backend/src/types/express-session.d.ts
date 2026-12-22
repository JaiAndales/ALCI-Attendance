import 'express-session';

declare module 'express-session' {
  interface SessionData {
    admin?: { id: string; username: string; displayName: string };
    account?: { id: string; username: string; displayName: string; role: 'admin' | 'scanner' };
  }
}
