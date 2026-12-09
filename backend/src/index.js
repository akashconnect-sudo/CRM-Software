import app from './app.js';
import { env } from './config/env.js';
import { brand } from './config/brand.js';

const PORT = env.port;
app.listen(PORT, () => {
  console.log(`${brand.name} API running on http://localhost:${PORT}`);
});
