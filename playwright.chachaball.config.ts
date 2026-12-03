import { defineConfig } from '@playwright/test';
export default defineConfig({
  testDir: './tests/chachaball-preview',
  timeout: 60000,
  // Remote WAV downloads and decoding can exceed the local five-second window.
  expect: { timeout: process.env.CHACHABALL_TEST_URL ? 20000 : 5000 },
  fullyParallel: false,
  reporter: [
    ['list'],
    ['json', { outputFile: 'test-results/chachaball-preview.json' }],
  ],
  use: {
    baseURL: process.env.CHACHABALL_TEST_URL ?? 'http://127.0.0.1:4175/',
    channel: process.env.PLAYWRIGHT_CHANNEL || 'chromium',
    launchOptions: { args: ['--enable-unsafe-swiftshader'] },
  },
  ...(process.env.CHACHABALL_TEST_URL
    ? {}
    : {
        webServer: {
          command:
            'npx vite preview --config vite.remaster.config.ts --host 127.0.0.1 --port 4175 --strictPort',
          url: 'http://127.0.0.1:4175',
          reuseExistingServer: false,
        },
      }),
});
