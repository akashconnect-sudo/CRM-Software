/**
 * Local-only: permanently remove Bin items older than BIN_RETENTION_DAYS (default 30).
 *
 * Usage:
 *   node scripts/purge-bin.js --dry-run
 *   node scripts/purge-bin.js
 *   node scripts/purge-bin.js --company=<companyId>
 *
 * Do not wire this to production cron without an explicit ops decision.
 */
import { purgeExpiredBinItems } from '../src/services/binService.js';

const args = process.argv.slice(2);
const dryRun = args.includes('--dry-run');
const companyArg = args.find((a) => a.startsWith('--company='));
const companyId = companyArg ? companyArg.slice('--company='.length).trim() || undefined : undefined;

async function main() {
  const result = await purgeExpiredBinItems({ dryRun, companyId });
  console.log(JSON.stringify(result, null, 2));
}

main()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error(err);
    process.exit(1);
  });
