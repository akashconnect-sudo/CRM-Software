/**
 * Singular/plural label helper — e.g. "1 open lead" / "3 open leads".
 * @param {number} count
 * @param {string} singular
 * @param {string} [plural]
 */
export function pluralize(count, singular, plural) {
  const n = Number(count);
  const safe = Number.isFinite(n) ? Math.max(0, Math.floor(n)) : 0;
  const many = plural || `${singular}s`;
  return `${safe} ${safe === 1 ? singular : many}`;
}

/** Convenience for open-lead counts used on Teams / Employees. */
export function openLeadLabel(count) {
  return pluralize(count, 'open lead');
}
