import { execFileSync } from 'node:child_process'
import { join } from 'node:path'
import type {
  AgentActivity,
  AgentConfirmRequest,
  AgentPostsFound,
  ConversationItem,
  ConversationSummary
} from '../src/shared/agent'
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

test('opens the assistant from the app bar', async ({ window }) => {
  await window.getByRole('button', { name: en.appBar.assistant }).click()

  await expect(window.getByRole('heading', { name: en.assistant.title })).toBeVisible()
  await expect(window.getByText(en.assistant.intro)).toBeVisible()
  // The searches and their filters belong to the Searches section.
  await expect(window.getByRole('navigation', { name: en.sidebar.title })).toBeHidden()
  await expect(window.getByRole('button', { name: en.filterBar.hide })).toBeHidden()

  const input = window.getByRole('textbox', { name: en.assistant.inputLabel })
  const send = window.getByRole('button', { name: en.assistant.send })
  await expect(send).toBeDisabled()
  await input.fill('   ')
  await expect(send).toBeDisabled()
  await input.fill('find posts')
  await expect(send).toBeEnabled()

  // The conversation, and what you typed, stay while you visit another section.
  await window.getByRole('button', { name: en.appBar.searches }).click()
  await window.getByRole('button', { name: en.appBar.assistant }).click()
  await expect(window.getByRole('heading', { name: en.assistant.title })).toBeVisible()
})

test('shows tool calls and asks before liking a post', async ({ electronApp, window }) => {
  await window.getByRole('button', { name: en.appBar.assistant }).click()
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

test('asks before posting a reply and shows the reply', async ({ electronApp, window }) => {
  await window.getByRole('button', { name: en.appBar.assistant }).click()
  const log = window.getByRole('log', { name: en.assistant.conversationLabel })

  const request: AgentConfirmRequest = {
    requestId: 'request-1',
    action: 'reply',
    url: 'https://www.threads.com/@someone/post/abc',
    text: 'Looking for a therapist in Berlin',
    reply: 'Try the directory at the Berlin chamber of psychotherapists.'
  }
  await sendEvent(electronApp, EventChannel.AgentConfirm, request)
  const card = log.getByRole('group', { name: en.assistant.confirmReplyTitle })
  await expect(card).toContainText(en.assistant.yourReply)
  await expect(card).toContainText(request.reply!)
  await expect(card).toContainText(en.assistant.replyingTo)
  await expect(card).toContainText(request.text!)
  await expect(card.getByRole('link', { name: en.assistant.openPost })).toHaveAttribute('href', request.url)
  // The assistant waits for the answer, so the Post reply button takes focus.
  await expect(card.getByRole('button', { name: en.assistant.postReply })).toBeFocused()
  await card.getByRole('button', { name: en.assistant.dontPost }).click()
  await expect(card).toContainText(en.assistant.replyDeclined)
  await expect(card.getByRole('button')).toHaveCount(0)

  // A reply call shows as its own activity row.
  await sendEvent(electronApp, EventChannel.AgentActivity, {
    id: 'call-1',
    tool: 'threads_reply_to_post',
    input: { url: request.url, text: request.reply },
    status: 'declined'
  } satisfies AgentActivity)
  await expect(log).toContainText(en.assistant.activity.reply)
})

test('shows posts under the tool call as soon as they arrive', async ({ electronApp, window }) => {
  await window.getByRole('button', { name: en.appBar.assistant }).click()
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

test('lists saved conversations in a sidebar and deletes them', async ({ electronApp, window }) => {
  await window.getByRole('button', { name: en.appBar.assistant }).click()
  const sidebar = window.getByRole('navigation', { name: en.conversations.title })
  await expect(sidebar).toContainText(en.conversations.empty)

  // Main reports each save, and the newest conversation comes first.
  const older: ConversationSummary = { id: 'older', title: 'Find posts about Rust', updatedAt: '2026-12-18T10:00:00.000Z' }
  const newer: ConversationSummary = { id: 'newer', title: 'Like posts about Zod', updatedAt: '2026-12-19T10:00:00.000Z' }
  await sendEvent(electronApp, EventChannel.AgentConversationSaved, older)
  await sendEvent(electronApp, EventChannel.AgentConversationSaved, newer)
  // Each row also has a delete button, named after the conversation.
  const rows = sidebar.getByRole('button', { name: /^(Find|Like) posts/ })
  await expect(rows).toHaveText([newer.title, older.title])
  await expect(sidebar).not.toContainText(en.conversations.empty)

  // Deleting asks first.
  await sidebar.getByRole('button', { name: en.conversations.delete(older.title) }).click()
  const dialog = window.getByRole('dialog', { name: en.conversations.deleteDialog.title(older.title) })
  await expect(dialog).toContainText(en.conversations.deleteDialog.message)
  await dialog.getByRole('button', { name: en.deleteDialog.confirm }).click()
  await expect(dialog).toBeHidden()
  await expect(rows).toHaveText([newer.title])
})

test('opens a saved conversation from the sidebar', async ({ electronApp, window }) => {
  // Save a conversation as main does, left as it would be if the app quit
  // during the reply.
  const userData = await electronApp.evaluate(({ app }) => app.getPath('userData'))
  const items: ConversationItem[] = [
    { kind: 'user', id: 'u1', text: 'Find posts about TypeScript' },
    {
      kind: 'activity',
      id: 'call-1',
      tool: 'threads_collect_posts',
      input: { query: 'typescript' },
      status: 'running',
      posts: [
        {
          id: 'https://www.threads.com/@ada/post/1',
          text: 'TypeScript 7 is out',
          url: 'https://www.threads.com/@ada/post/1',
          publishedAt: null,
          likeCount: 3,
          replyCount: 0
        }
      ]
    },
    { kind: 'confirm', id: 'request-1', url: 'https://www.threads.com/@ada/post/1', text: 'TypeScript 7 is out', allowed: null },
    { kind: 'error', id: 'e1', reason: null }
  ]
  const sql = `INSERT INTO conversations (id, title, messages, items, updated_at)
    VALUES ('saved', 'Find posts about TypeScript', '[]', '${JSON.stringify(items).replaceAll("'", "''")}', '2026-12-19T10:00:00.000Z');`
  execFileSync('sqlite3', [join(userData, 'threads.db'), sql])
  await window.reload()

  await window.getByRole('button', { name: en.appBar.assistant }).click()
  const sidebar = window.getByRole('navigation', { name: en.conversations.title })
  const row = sidebar.getByRole('button', { name: 'Find posts about TypeScript', exact: true })
  await row.click()
  await expect(row).toHaveAttribute('aria-current', 'page')

  const log = window.getByRole('log', { name: en.assistant.conversationLabel })
  await expect(log).toContainText('Find posts about TypeScript')
  await expect(log.getByRole('list', { name: en.assistant.foundPosts })).toContainText('TypeScript 7 is out')
  // What was left open when the app quit counts as failed and declined.
  await expect(log).toContainText(en.assistant.status.failed)
  await expect(log.getByRole('group', { name: en.assistant.confirmTitle })).toContainText(en.assistant.declined)
  await expect(log).toContainText(en.assistant.stopped)

  // A new conversation leaves it, and it stays in the list.
  await window.getByRole('button', { name: en.assistant.newConversation }).click()
  await expect(window.getByText(en.assistant.intro)).toBeVisible()
  await expect(row).not.toHaveAttribute('aria-current', 'page')
})

test('keeps the window in place when the conversation grows long', async ({ electronApp, window }) => {
  await window.getByRole('button', { name: en.appBar.assistant }).click()
  const posts: SearchResult[] = Array.from({ length: 40 }, (_, n) => ({
    id: `https://www.threads.com/@author/post/${n}`,
    text: `Post number ${n}`,
    url: `https://www.threads.com/@author/post/${n}`,
    publishedAt: null,
    likeCount: n,
    replyCount: 0
  }))
  for (let call = 0; call < 3; call++) {
    const activity: AgentActivity = { id: `call-${call}`, tool: 'threads_read_posts', input: {}, status: 'done' }
    await sendEvent(electronApp, EventChannel.AgentActivity, activity)
    await sendEvent(electronApp, EventChannel.AgentPostsFound, { activityId: activity.id, posts })
  }
  const log = window.getByRole('log', { name: en.assistant.conversationLabel })
  await expect(log.getByRole('list', { name: en.assistant.foundPosts })).toHaveCount(3)

  // Only the log scrolls. The page itself never does, so the app bar stays.
  const page = await window.evaluate(() => {
    const root = document.scrollingElement!
    return { scrollHeight: root.scrollHeight, clientHeight: root.clientHeight }
  })
  expect(page.scrollHeight).toBe(page.clientHeight)
  await expect(window.getByRole('button', { name: en.appBar.assistant })).toBeInViewport()
})

test('turns auto reply on with a reply text and remembers both', async ({ window }) => {
  await window.getByRole('button', { name: en.appBar.assistant }).click()
  const panel = window.getByRole('complementary', { name: en.autoReply.title })
  const checkbox = panel.getByRole('checkbox', { name: en.autoReply.enable })
  const text = panel.getByRole('textbox', { name: en.autoReply.text })
  const vary = panel.getByRole('checkbox', { name: en.autoReply.vary })

  // There's nothing to reply with yet, so it can't be turned on.
  await expect(checkbox).toBeDisabled()
  await expect(checkbox).not.toBeChecked()
  await expect(vary).toBeDisabled()
  await expect(panel).toContainText(en.autoReply.needsText)

  await text.fill('Thanks for sharing!')
  await expect(panel).toContainText(en.autoReply.count(19, 500))
  await expect(checkbox).toBeEnabled()
  await checkbox.check()
  await expect(panel).toContainText(en.autoReply.enableHint)
  await vary.check()
  await expect(panel).toContainText(en.autoReply.varyHint)

  // Both are saved in main, so they come back after a reload.
  await window.reload()
  await window.getByRole('button', { name: en.appBar.assistant }).click()
  await expect(checkbox).toBeChecked()
  await expect(vary).toBeChecked()
  await expect(text).toHaveValue('Thanks for sharing!')

  // Without text, it's off, even though it was on.
  await text.fill('')
  await expect(checkbox).not.toBeChecked()
  await expect(checkbox).toBeDisabled()

  // The panel collapses to its toggle, and the setting stays.
  await panel.getByRole('button', { name: en.autoReply.hide }).click()
  await expect(text).toBeHidden()
  await panel.getByRole('button', { name: en.autoReply.show }).click()
  await expect(text).toHaveValue('')
})

test('shows the reply each auto reply posted', async ({ electronApp, window }) => {
  await window.getByRole('button', { name: en.appBar.assistant }).click()
  const log = window.getByRole('log', { name: en.assistant.conversationLabel })
  await sendEvent(electronApp, EventChannel.AgentActivity, {
    id: 'auto-1',
    tool: 'auto_reply',
    input: { url: 'https://www.threads.com/@a/post/1', text: 'Thank you so much for sharing!' },
    status: 'done'
  } satisfies AgentActivity)
  const row = log.getByRole('listitem').filter({ hasText: en.assistant.activity.autoReply })
  await expect(row).toContainText('“Thank you so much for sharing!”')
})
