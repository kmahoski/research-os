import { defineConfig } from '@playwright/test'
import { existsSync } from 'node:fs'
const testPort = Number(process.env.ROS_TEST_PORT || 43751)
const baseURL = process.env.ROS_URL || 'http://127.0.0.1:' + testPort
const transfer = process.env.ROS_TRANSFER_ONLY === '1'
const engine = transfer ? 'chromium' : (process.env.ROS_ENGINE ?? 'chromium')
if (engine !== 'chromium' && engine !== 'webkit' && engine !== 'firefox')
  throw new Error('ROS_ENGINE must be chromium, webkit, or firefox.')
const hasChrome = existsSync('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome')
export default defineConfig({
  testDir: transfer ? 'tests/transfer' : 'tests/e2e',
  outputDir: 'build/browser',
  timeout: 70000,
  expect: { timeout: 12000 },
  workers: 1,
  retries: 0,
  reporter: 'list',
  use: {
    actionTimeout: 12000,
    baseURL,
    browserName: engine,
    channel:
      engine === 'chromium'
        ? process.env.ROS_BROWSER || (hasChrome ? 'chrome' : undefined)
        : undefined,
    viewport: { width: 1440, height: 920 },
    acceptDownloads: true,
  },
  webServer: process.env.ROS_URL
    ? undefined
    : { command: 'PORT=' + testPort + ' pnpm start', url: baseURL, reuseExistingServer: false },
})
