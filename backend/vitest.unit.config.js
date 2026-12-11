import { defineConfig } from 'vitest/config';
import path from 'path';
import { fileURLToPath } from 'url';

const root = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  test: {
    name: 'unit',
    environment: 'node',
    include: ['tests/unit/**/*.{test,spec}.js'],
    setupFiles: ['tests/setup/loadTestEnv.js'],
    reporters: ['default', 'junit'],
    outputFile: {
      junit: path.resolve(root, '../reports/junit/backend-unit.xml'),
    },
    coverage: {
      provider: 'v8',
      reportsDirectory: path.resolve(root, '../reports/coverage/backend-unit'),
      reporter: ['text', 'html', 'lcov'],
      // Critical pure modules for Stage 2 unit gate (integration covers the rest)
      include: [
        'src/utils/phone.js',
        'src/utils/maskContact.js',
        'src/utils/assignmentMath.js',
        'src/utils/duplicateDetect.js',
        'src/utils/binRetention.js',
      ],
      thresholds: {
        lines: 85,
        functions: 85,
        statements: 85,
      },
    },
  },
});
