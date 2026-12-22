export function getHealth() {
  return { status: 'ok', service: 'alci-connect-api', timestamp: new Date().toISOString() };
}
