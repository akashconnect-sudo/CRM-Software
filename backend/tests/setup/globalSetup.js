import './loadTestEnv.js';
import { pushTestSchema } from './db.js';

export default async function globalSetup() {
  console.log('\n[test] Preparing throwaway database schema…');
  pushTestSchema();
  console.log('[test] Schema ready.\n');
}
