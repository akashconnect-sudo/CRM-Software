/**
 * Map common Supabase / Vercel Postgres env names → Prisma DATABASE_URL / DIRECT_URL.
 * Also replaces leftover placeholders like @HOST from bad env imports.
 */
function isBadDbUrl(value) {
  const v = String(value || '').trim();
  if (!v) return true;
  if (/PASTE_/i.test(v)) return true;
  if (/@(HOST|USER)([:/?]|$)/i.test(v)) return true;
  if (/:\/\/USER:PASSWORD@/i.test(v)) return true;
  return false;
}

function pick(...keys) {
  for (const key of keys) {
    const val = process.env[key];
    if (val && String(val).trim() && !isBadDbUrl(val)) return String(val).trim().replace(/[\r\n]+/g, '');
  }
  return '';
}

export function hydrateDatabaseEnv() {
  if (isBadDbUrl(process.env.DATABASE_URL)) {
    const next = pick(
      'POSTGRES_PRISMA_URL',
      'POSTGRES_URL',
      'DATABASE_URL'
    );
    if (next) process.env.DATABASE_URL = next;
  }

  if (isBadDbUrl(process.env.DIRECT_URL)) {
    const next = pick(
      'POSTGRES_URL_NON_POOLING',
      'POSTGRES_PRISMA_URL',
      'DIRECT_URL',
      'DATABASE_URL'
    );
    if (next) process.env.DIRECT_URL = next;
  }

  // Prisma prefers postgresql:// scheme
  if (process.env.DATABASE_URL?.startsWith('postgres://')) {
    process.env.DATABASE_URL = process.env.DATABASE_URL.replace(/^postgres:\/\//, 'postgresql://');
  }
  if (process.env.DIRECT_URL?.startsWith('postgres://')) {
    process.env.DIRECT_URL = process.env.DIRECT_URL.replace(/^postgres:\/\//, 'postgresql://');
  }
}

hydrateDatabaseEnv();
