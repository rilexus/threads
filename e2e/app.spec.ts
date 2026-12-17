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
  await window.getByRole('button', { name: en.sidebar.settings }).click()
  await expect(window.getByRole('heading', { name: en.settings.general })).toBeVisible()

  await window.getByRole('button', { name: en.settings.done }).click()
  await expect(window.getByRole('button', { name: en.sidebar.newSearch })).toBeVisible()
})

test('runs the main process with test data', async ({ electronApp }) => {
  // `evaluate` runs in the main process and gets the `electron` module.
  const userData = await electronApp.evaluate(({ app }) => app.getPath('userData'))
  expect(userData).toContain('threads-e2e-')
})
