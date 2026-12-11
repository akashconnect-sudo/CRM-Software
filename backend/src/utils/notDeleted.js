/** Prisma where fragment: live (not in Bin) rows only. */
export const notDeleted = { deletedAt: null };

/** Merge into an existing where object without clobbering an explicit deletedAt. */
export function withNotDeleted(where = {}) {
  if (where && Object.prototype.hasOwnProperty.call(where, 'deletedAt')) return where;
  return { ...where, deletedAt: null };
}
