// Anchor expiry to creation, including when a queue worker rewrites a report.
export const retentionDays = 60;
export function expiresAt(createdAt: string) {
  return Date.parse(createdAt) + retentionDays * 86400000;
}
export function retained(createdAt: string) {
  return expiresAt(createdAt) > Date.now();
}
export function expiry(createdAt: string) {
  const remaining = Math.ceil((expiresAt(createdAt) - Date.now()) / 1000);
  if (!(remaining > 0)) throw Error("Record expired");
  return { ttl: { value: remaining, unit: "SECONDS" as const } };
}
