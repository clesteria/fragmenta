import { defineConfig, devices } from '@playwright/test'

/**
 * 大量ノート描画・操作性能ベンチマーク用 Playwright 設定。
 * 通常 E2E（playwright.config.ts）と分離し、計測ブレを防ぐため --workers=1 で直列実行する。
 */
export default defineConfig({
  testDir: './e2e-bench',
  fullyParallel: false,
  forbidOnly: !!process.env.CI,
  retries: 0,
  workers: 1,
  timeout: 180 * 1000,
  reporter: [
    ['list'],
    ['json', { outputFile: 'bench-results/playwright-report.json' }],
  ],
  outputDir: 'bench-results/test-results',
  use: {
    baseURL: 'http://127.0.0.1:4173',
    trace: 'off',
    screenshot: 'off',
    video: 'off',
    locale: 'ja-JP',
  },
  projects: [
    {
      name: 'blink',
      use: { ...devices['Desktop Chrome'] },
    },
    {
      name: 'webkit',
      use: { ...devices['Desktop Safari'] },
    },
    {
      name: 'gecko',
      use: { ...devices['Desktop Firefox'] },
    },
  ],
  webServer: {
    command: 'npm run preview -- --host 127.0.0.1 --port 4173 --strictPort',
    url: 'http://127.0.0.1:4173',
    reuseExistingServer: !process.env.CI,
    timeout: 30 * 1000,
  },
})
