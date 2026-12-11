/** Start of local calendar day. */
export function startOfLocalDay(date = new Date()) {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  return d;
}

/** End of local calendar day. */
export function endOfLocalDay(date = new Date()) {
  const d = new Date(date);
  d.setHours(23, 59, 59, 999);
  return d;
}

/** True when scheduledAt falls on the same local calendar day as `now`. */
export function isDueToday(scheduledAt, now = new Date()) {
  if (!scheduledAt) return false;
  const t = new Date(scheduledAt).getTime();
  if (!Number.isFinite(t)) return false;
  return t >= startOfLocalDay(now).getTime() && t <= endOfLocalDay(now).getTime();
}

/** True when scheduledAt is before the start of today (missed / overdue). */
export function isOverdue(scheduledAt, now = new Date()) {
  if (!scheduledAt) return false;
  const t = new Date(scheduledAt).getTime();
  if (!Number.isFinite(t)) return false;
  return t < startOfLocalDay(now).getTime();
}
