import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const backendRoot = path.resolve(__dirname, '../..');

process.env.NODE_ENV = 'test';
process.env.LOAD_ENV_TEST = '1';
dotenv.config({ path: path.join(backendRoot, '.env.test'), override: true });
