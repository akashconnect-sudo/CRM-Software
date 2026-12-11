import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const credPath = path.join(
  path.dirname(fileURLToPath(import.meta.url)),
  '..',
  '.auth',
  'credentials.json'
);

export function loadE2eCredentials() {
  if (!fs.existsSync(credPath)) {
    throw new Error(`Missing E2E credentials at ${credPath} — global setup did not run`);
  }
  return JSON.parse(fs.readFileSync(credPath, 'utf8'));
}
