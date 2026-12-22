export const SCHOOL_TIME_ZONE = 'Asia/Manila';
const dateFormatter = new Intl.DateTimeFormat('en-US', { timeZone: SCHOOL_TIME_ZONE, month: '2-digit', day: '2-digit', year: 'numeric' });
const timeFormatter = new Intl.DateTimeFormat('en-US', { timeZone: SCHOOL_TIME_ZONE, hour: '2-digit', minute: '2-digit', hour12: true });
export function formatDate(value: string | Date | null | undefined): string {
  if (!value) return '—';
  if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)) { const [y,m,d]=value.split('-'); return `${m}-${d}-${y}`; }
  return dateFormatter.format(new Date(value));
}
export function formatLongDate(value: string | Date): string { return new Intl.DateTimeFormat('en-US',{timeZone:SCHOOL_TIME_ZONE,month:'long',day:'numeric',year:'numeric'}).format(new Date(value)); }
export function formatTime(value: string | Date | null | undefined): string { return value ? timeFormatter.format(new Date(value)) : '—'; }
export function formatDateTime(value: string | Date | null | undefined): string { return value ? `${formatDate(value)} ${formatTime(value)}` : '—'; }
export function schoolTodayIso(now = new Date()): string { const parts=new Intl.DateTimeFormat('en-CA',{timeZone:SCHOOL_TIME_ZONE,year:'numeric',month:'2-digit',day:'2-digit'}).format(now); return parts; }
export function parseDisplayDate(value: string): string | null {
  const match=/^(\d{2})-(\d{2})-(\d{4})$/.exec(value.trim()); if(!match) return null;
  const month=Number(match[1]),day=Number(match[2]),year=Number(match[3]); const check=new Date(Date.UTC(year,month-1,day));
  if(check.getUTCFullYear()!==year||check.getUTCMonth()!==month-1||check.getUTCDate()!==day) return null;
  return `${match[3]}-${match[1]}-${match[2]}`;
}
