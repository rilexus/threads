import { defineConfig } from '@playwright/test'

// Tests launch the built app from `out/`. Run `npm run test:e2e`, which builds
// first.
export default defineConfig({
  testDir: './e2e',
  // Each test launches its own app window. Running them one at a time keeps
  // windows from stealing focus from each other.
  workers: 1,
  timeout: 30_000,
  retries: process.env['CI'] ? 1 : 0,
  reporter: process.env['CI'] ? 'github' : 'list',
  use: {
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure'
  }
})
