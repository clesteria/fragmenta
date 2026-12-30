import { defineConfig, devices } from '@playwright/test'

export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  workers: process.env.CI ? 1 : undefined,
  reporter: [
    ['html', { open: 'never', outputFolder: 'playwright-report' }],
    ['list'],
  ],
  outputDir: 'test-results',
  use: {
    baseURL: 'http://127.0.0.1:4173',
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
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
  webServer: [
    {
      command: 'npm run preview -- --host 127.0.0.1 --port 4173 --strictPort',
      url: 'http://127.0.0.1:4173',
      reuseExistingServer: !process.env.CI,
      timeout: 30 * 1000,
    },
    {
      // Vite 8 の vite:command-lock は同一プロジェクト内の複数 preview 起動を制限するため --bypass-lock を指定
      command:
        'VITE_ENABLE_SHARE_LINK=true npx vite build --outDir dist-share && npm run preview -- --outDir dist-share --host 127.0.0.1 --port 4174 --strictPort --bypass-lock',
      url: 'http://127.0.0.1:4174',
      reuseExistingServer: !process.env.CI,
      timeout: 60 * 1000,
    },
    {
      command:
        'VITE_ENABLE_WORKSPACES=false VITE_STORAGE_MODE=remote VITE_STORAGE_PROVIDER=s3 VITE_S3_PUBLIC_URL=https://pub.mock.local VITE_ENABLE_SHARE_LINK=true npx vite build --outDir dist-public-single && npm run preview -- --outDir dist-public-single --host 127.0.0.1 --port 4175 --strictPort --bypass-lock',
      url: 'http://127.0.0.1:4175',
      reuseExistingServer: !process.env.CI,
      timeout: 60 * 1000,
    },
    {
      command:
        'VITE_IS_DEMO=true npx vite build --outDir dist-demo && npm run preview -- --outDir dist-demo --host 127.0.0.1 --port 4176 --strictPort --bypass-lock',
      url: 'http://127.0.0.1:4176',
      reuseExistingServer: !process.env.CI,
      timeout: 60 * 1000,
    },
    {
      command:
        'VITE_TAURI=true npx vite build --outDir dist-tauri && npm run preview -- --outDir dist-tauri --host 127.0.0.1 --port 4177 --strictPort --bypass-lock',
      url: 'http://127.0.0.1:4177',
      reuseExistingServer: !process.env.CI,
      timeout: 60 * 1000,
    },
  ],
})
