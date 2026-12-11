/**
 * Pure assignment helpers (extracted from assignmentService for unit tests).
 * Behavior matches round-robin next-index and fewest-open picker.
 */

/** Next round-robin index given ordered employee ids and last assigned id. */
export function nextRoundRobinIndex(employeeIds, lastEmployeeId) {
  const ids = employeeIds || [];
  if (!ids.length) return -1;
  if (!lastEmployeeId) return 0;
  const lastIdx = ids.findIndex((id) => id === lastEmployeeId);
  if (lastIdx < 0) return 0;
  return (lastIdx + 1) % ids.length;
}

/**
 * Pick member with fewest open leads.
 * @param {string[]} memberIds
 * @param {Map<string, number>|Record<string, number>} openCounts
 */
export function pickFewestOpenMember(memberIds, openCounts) {
  const members = memberIds || [];
  if (!members.length) return null;
  const get = (id) => {
    if (openCounts instanceof Map) return openCounts.get(id) ?? 0;
    return openCounts?.[id] ?? 0;
  };
  let pick = members[0];
  let best = get(pick);
  for (const id of members) {
    const n = get(id);
    if (n < best) {
      best = n;
      pick = id;
    }
  }
  return pick;
}
