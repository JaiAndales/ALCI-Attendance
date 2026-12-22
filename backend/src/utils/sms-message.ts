export function buildAttendanceSmsMessage(event: { studentName: string; notificationType: 'TIME_IN' | 'TIME_OUT'; occurredAt: Date | string }) {
  const date = new Date(event.occurredAt);
  const dateText = new Intl.DateTimeFormat('en-US', { timeZone: 'Asia/Manila', month: '2-digit', day: '2-digit', year: 'numeric' }).format(date).replaceAll('/', '-');
  const timeText = new Intl.DateTimeFormat('en-US', { timeZone: 'Asia/Manila', hour: '2-digit', minute: '2-digit', hour12: true }).format(date);
  if (event.notificationType === 'TIME_IN') {
    return `ALCI CONNECT: Good day! Your child, ${event.studentName}, has successfully recorded TIME-IN at ALCI on ${dateText} at ${timeText}.`;
  }
  return `ALCI CONNECT: Your child, ${event.studentName}, has successfully recorded TIME-OUT at ALCI on ${dateText} at ${timeText}.`;
}
