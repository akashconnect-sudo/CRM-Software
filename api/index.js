import 'dotenv/config';
import { hydrateDatabaseEnv } from '../backend/src/config/hydrateDbEnv.js';

hydrateDatabaseEnv();

export { default } from '../backend/src/app.js';
