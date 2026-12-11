import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import path from 'path';
import { fileURLToPath } from 'url';

const root = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  plugins: [react()],
  test: {
    name: 'frontend-unit',
    environment: 'jsdom',
    include: ['src/**/*.{test,spec}.{js,jsx}', 'tests/**/*.{test,spec}.{js,jsx}'],
    reporters: ['default', 'junit'],
    outputFile: {
      junit: path.resolve(root, '../reports/junit/frontend-unit.xml'),
    },
    coverage: {
      provider: 'v8',
      reportsDirectory: path.resolve(root, '../reports/coverage/frontend-unit'),
      reporter: ['text', 'html', 'lcov'],
      include: [
        'src/utils/leadScore.js',
        'src/utils/avatarPresentation.js',
        'src/utils/pluralize.js',
        'src/utils/dateHelpers.js',
        'src/utils/confirmCopy.js',
        'src/utils/apiError.js',
        'src/utils/parseLeadsFile.js',
      ],
      thresholds: {
        lines: 85,
        functions: 80,
        statements: 85,
      },
    },
  },
});
