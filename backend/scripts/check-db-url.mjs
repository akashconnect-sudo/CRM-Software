/** Quick sanity check — never print credentials. */
const url = process.env.DATABASE_URL || '';
if (!url) {
  console.error('Database URL env is empty');
  process.exit(1);
}
try {
  const u = new URL(url.replace(/^postgres:/, 'postgresql:'));
  const placeholderHost = /^(HOST|USER|localhost)$/i.test(u.hostname) || u.hostname.includes('PASTE_');
  console.log({
    protocol: u.protocol,
    host: u.hostname,
    port: u.port || '(default)',
    db: u.pathname,
    hasUser: Boolean(u.username),
    looksPlaceholder: placeholderHost,
  });
} catch (e) {
  console.error('Invalid database URL', e.message);
  process.exit(1);
}
