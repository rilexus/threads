import { en } from '../src/shared/i18n/en'
import { expect, test } from './fixtures'

test('opens one window with an empty sidebar', async ({ electronApp, window }) => {
  expect(electronApp.windows()).toHaveLength(1)
  await expect(window.getByRole('button', { name: en.sidebar.newSearch })).toBeVisible()
  await expect(window.getByText(en.results.noSearch)).toBeVisible()
})

test('adds a search and keeps it after a reload', async ({ window }) => {
  const name = 'electron'
  await window.getByRole('button', { name: en.sidebar.newSearch }).click()

  const dialog = window.getByRole('dialog', { name: en.searchDialog.title })
  const add = dialog.getByRole('button', { name: en.searchDialog.add })
  await expect(add).toBeDisabled()
  await dialog.getByLabel(en.searchDialog.nameLabel).fill(name)
  await add.click()
  await expect(dialog).toBeHidden()

  const sidebar = window.getByRole('navigation', { name: en.sidebar.title })
  await expect(sidebar.getByText(name, { exact: true })).toBeVisible()

  // The search is saved in the database, not only in the page.
  await window.reload()
  await expect(sidebar.getByText(name, { exact: true })).toBeVisible()
})

test('opens and closes settings', async ({ window }) => {
  const settings = window.getByRole('button', { name: en.appBar.settings })
  await settings.click()
  await expect(window.getByRole('heading', { name: en.settings.general })).toBeVisible()
  await expect(settings).toHaveAttribute('aria-pressed', 'true')

  await window.getByRole('button', { name: en.settings.done }).click()
  await expect(window.getByRole('button', { name: en.sidebar.newSearch })).toBeVisible()
  // Focus goes back to the button that opened settings.
  await expect(settings).toBeFocused()

  // The Settings button also closes them.
  await settings.click()
  await settings.click()
  await expect(window.getByRole('heading', { name: en.settings.general })).toBeHidden()
  await expect(settings).toHaveAttribute('aria-pressed', 'false')
})

test('switches sections from the app bar', async ({ window }) => {
  const sections = window.getByRole('navigation', { name: en.appBar.label })
  const searchesTab = sections.getByRole('button', { name: en.appBar.searches })
  const assistantTab = sections.getByRole('button', { name: en.appBar.assistant })
  await expect(searchesTab).toHaveAttribute('aria-current', 'page')

  await assistantTab.click()
  await expect(assistantTab).toHaveAttribute('aria-current', 'page')
  await expect(searchesTab).not.toHaveAttribute('aria-current', 'page')
  await expect(window.getByRole('navigation', { name: en.sidebar.title })).toBeHidden()

  // From settings, a tab leaves settings and shows its section.
  await window.getByRole('button', { name: en.appBar.settings }).click()
  await expect(assistantTab).not.toHaveAttribute('aria-current', 'page')
  await searchesTab.click()
  await expect(window.getByRole('heading', { name: en.settings.general })).toBeHidden()
  await expect(window.getByRole('navigation', { name: en.sidebar.title })).toBeVisible()
})

test('runs the main process with test data', async ({ electronApp }) => {
  // `evaluate` runs in the main process and gets the `electron` module.
  const userData = await electronApp.evaluate(({ app }) => app.getPath('userData'))
  expect(userData).toContain('threads-e2e-')
})
