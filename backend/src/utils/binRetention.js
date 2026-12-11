/**
 * Bin retention math (UTC). Default 30 days — override via BIN_RETENTION_DAYS.
 */

export function resolveRetentionDays(raw = process.env.BIN_RETENTION_DAYS) {
  const n = Number(raw);
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : 30;
}

export function binExpiresAt(deletedAt, retentionDays = resolveRetentionDays()) {
  const d = new Date(deletedAt);
  d.setUTCDate(d.getUTCDate() + retentionDays);
  return d;
}

export function daysUntilPurge(
  deletedAt,
  now = new Date(),
  retentionDays = resolveRetentionDays()
) {
  const ms = binExpiresAt(deletedAt, retentionDays).getTime() - now.getTime();
  return Math.max(0, Math.ceil(ms / (24 * 60 * 60 * 1000)));
}
