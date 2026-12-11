import { defineConfig } from 'vitest/config';
import path from 'path';
import { fileURLToPath } from 'url';

const root = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  test: {
    name: 'integration',
    environment: 'node',
    include: ['tests/integration/**/*.{test,spec}.js'],
    globalSetup: ['tests/setup/globalSetup.js'],
    setupFiles: ['tests/setup/vitestSetup.js'],
    fileParallelism: false,
    pool: 'forks',
    poolOptions: { forks: { singleFork: true } },
    testTimeout: 30000,
    hookTimeout: 60000,
    reporters: ['default', 'junit'],
    outputFile: {
      junit: path.resolve(root, '../reports/junit/backend-integration.xml'),
    },
    coverage: {
      provider: 'v8',
      reportsDirectory: path.resolve(root, '../reports/coverage/backend-integration'),
      reporter: ['text', 'html', 'lcov'],
      include: ['src/**/*.js'],
    },
  },
});
