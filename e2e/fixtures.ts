import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { en } from '../src/shared/i18n/en'
import { InvokeChannel } from '../src/shared/ipc'
import { _electron as electron, expect, test as base, type ElectronApplication, type Page } from '@playwright/test'

interface AppFixtures {
  /** The running app. Use it to evaluate code in the main process. */
  electronApp: ElectronApplication
  /** The app's main window, in English, with an empty database. */
  window: Page
}

export const test = base.extend<AppFixtures>({
  electronApp: async ({}, use) => {
    const userData = await mkdtemp(join(tmpdir(), 'threads-e2e-'))
    const app = await electron.launch({
      args: [join(__dirname, '../out/main/index.js')],
      env: { ...process.env, THREADS_USER_DATA: userData }
    })
    await use(app)
    await app.close()
    await rm(userData, { recursive: true, force: true })
  },

  window: async ({ electronApp }, use) => {
    const window = await electronApp.firstWindow()
    // Pin the language so tests don't depend on the system language. The page
    // reads the language on load, so reload after saving it.
    await window.evaluate(
      (channel) => window.api.invoke(channel, 'en'),
      InvokeChannel.SettingsSetLanguage
    )
    await window.reload()
    await expect(window.getByRole('navigation', { name: en.sidebar.title })).toBeVisible()
    await use(window)
  }
})

export { expect }
