import type { AgentActivity, AgentConfirmRequest, AgentPostsFound } from '../src/shared/agent'
import type { SearchResult } from '../src/shared/search'
import { en } from '../src/shared/i18n/en'
import { EventChannel } from '../src/shared/ipc'
import { expect, test } from './fixtures'
import type { ElectronApplication } from '@playwright/test'

// These tests don't send messages: that would call the model with a real key
// from .env, and the model could open Chrome. Main's events are sent directly.

/** Sends an event to the window as main would. */
async function sendEvent(app: ElectronApplication, channel: string, payload: unknown) {
  await app.evaluate(
    ({ BrowserWindow }, [channel, payload]) =>
      BrowserWindow.getAllWindows()[0].webContents.send(channel as string, payload),
    [channel, payload] as const
  )
}

test('opens the assistant from the sidebar and goes back to a search', async ({ window }) => {
  const assistantButton = window.getByRole('button', { name: en.sidebar.assistant })
  await assistantButton.click()

  await expect(window.getByRole('heading', { name: en.assistant.title })).toBeVisible()
  await expect(assistantButton).toHaveAttribute('aria-current', 'page')
  await expect(window.getByText(en.assistant.intro)).toBeVisible()
  // The filters belong to a search, so they hide.
  await expect(window.getByRole('button', { name: en.filterBar.hide })).toBeHidden()

  const input = window.getByRole('textbox', { name: en.assistant.inputLabel })
  const send = window.getByRole('button', { name: en.assistant.send })
  await expect(send).toBeDisabled()
  await input.fill('   ')
  await expect(send).toBeDisabled()
  await input.fill('find posts')
  await expect(send).toBeEnabled()

  // Selecting a search shows its posts again.
  await window.getByRole('button', { name: en.sidebar.newSearch }).click()
  const dialog = window.getByRole('dialog', { name: en.searchDialog.title })
  await dialog.getByLabel(en.searchDialog.nameLabel).fill('electron')
  await dialog.getByRole('button', { name: en.searchDialog.add }).click()
  await expect(window.getByRole('heading', { name: en.assistant.title })).toBeHidden()
  await expect(assistantButton).not.toHaveAttribute('aria-current', 'page')
})

test('shows tool calls and asks before liking a post', async ({ electronApp, window }) => {
  await window.getByRole('button', { name: en.sidebar.assistant }).click()
  const log = window.getByRole('log', { name: en.assistant.conversationLabel })

  const activity: AgentActivity = {
    id: 'call-1',
    tool: 'threads_collect_posts',
    input: { query: 'typescript', count: 5 },
    status: 'running'
  }
  await sendEvent(electronApp, EventChannel.AgentActivity, activity)
  const row = log.getByRole('listitem').filter({ hasText: en.assistant.activity.collect('typescript') })
  await expect(row).toContainText(en.assistant.status.running)

  // An update replaces the row instead of adding one.
  await sendEvent(electronApp, EventChannel.AgentActivity, { ...activity, status: 'failed', error: 'Timed out.' })
  await expect(row).toHaveCount(1)
  await expect(row).toContainText(en.assistant.status.failed)
  await expect(row).toContainText('Timed out.')

  const request: AgentConfirmRequest = {
    requestId: 'request-1',
    action: 'like',
    url: 'https://www.threads.com/@someone/post/abc',
    text: 'A post about TypeScript'
  }
  await sendEvent(electronApp, EventChannel.AgentConfirm, request)
  const card = log.getByRole('group', { name: en.assistant.confirmTitle })
  await expect(card).toContainText(request.text!)
  await expect(card.getByRole('link', { name: en.assistant.openPost })).toHaveAttribute('href', request.url)
  // The assistant waits for the answer, so the Like button takes focus.
  const like = card.getByRole('button', { name: en.assistant.like, exact: true })
  await expect(like).toBeFocused()
  await like.click()
  await expect(card).toContainText(en.assistant.allowed)
  await expect(card.getByRole('button')).toHaveCount(0)

  // An address that isn't on Threads gets no link.
  await sendEvent(electronApp, EventChannel.AgentConfirm, {
    ...request,
    requestId: 'request-2',
    url: 'javascript:alert(1)',
    text: null
  })
  const second = log.getByRole('group', { name: en.assistant.confirmTitle }).nth(1)
  await expect(second).toContainText(en.assistant.confirmNoText)
  await expect(second.getByRole('link')).toHaveCount(0)
  await second.getByRole('button', { name: en.assistant.dontLike }).click()
  await expect(second).toContainText(en.assistant.declined)

  // A new conversation clears the log.
  await window.getByRole('button', { name: en.assistant.newConversation }).click()
  await expect(window.getByText(en.assistant.intro)).toBeVisible()
  await expect(log.getByRole('group')).toHaveCount(0)
})

test('shows posts under the tool call as soon as they arrive', async ({ electronApp, window }) => {
  await window.getByRole('button', { name: en.sidebar.assistant }).click()
  const log = window.getByRole('log', { name: en.assistant.conversationLabel })
  const post = (n: number): SearchResult => ({
    id: `https://www.threads.com/@author${n}/post/${n}`,
    text: `Post number ${n}`,
    url: `https://www.threads.com/@author${n}/post/${n}`,
    publishedAt: null,
    likeCount: n,
    replyCount: 0
  })
  const activity: AgentActivity = {
    id: 'call-1',
    tool: 'threads_collect_posts',
    input: { query: 'typescript' },
    status: 'running'
  }
  await sendEvent(electronApp, EventChannel.AgentActivity, activity)

  // The first batch shows while the call still runs.
  const first: AgentPostsFound = { activityId: 'call-1', posts: [post(1), post(2)] }
  await sendEvent(electronApp, EventChannel.AgentPostsFound, first)
  const found = log.getByRole('list', { name: en.assistant.foundPosts })
  await expect(found.getByRole('listitem')).toHaveCount(2)
  await expect(found).toContainText('Post number 1')
  await expect(found).toContainText('author2')
  await expect(log).toContainText(`${en.assistant.activity.collect('typescript')} · ${en.results.count(2)}`)

  // A later batch adds to it, skipping posts already shown.
  await sendEvent(electronApp, EventChannel.AgentPostsFound, { activityId: 'call-1', posts: [post(2), post(3)] })
  await expect(found.getByRole('listitem')).toHaveCount(3)

  // Finishing the call keeps its posts.
  await sendEvent(electronApp, EventChannel.AgentActivity, { ...activity, status: 'done' })
  await expect(found.getByRole('listitem')).toHaveCount(3)
  await expect(log).toContainText(en.results.count(3))
  // Posts in the chat can be opened, but not deleted.
  await expect(found.getByRole('link', { name: en.results.openPost })).toHaveCount(3)
  await expect(found.getByRole('button', { name: en.results.deletePost })).toHaveCount(0)
})
