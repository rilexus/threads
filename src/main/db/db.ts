import { randomUUID } from 'node:crypto'
import { join } from 'node:path'
import Database from 'better-sqlite3'
import { app } from 'electron'
import { TimeRange, type SearchFilter, type SearchResult } from '../../shared/search'
import type { SearchSettings, SearchRecord } from '../../shared/searches'

let db: Database.Database | undefined

/** Opens the app's database in its user data folder, creating it on first use. */
function getDatabase(): Database.Database {
  if (db) return db

  db = new Database(join(app.getPath('userData'), 'threads.db'))
  db.pragma('journal_mode = WAL')
  db.pragma('foreign_keys = ON')
  db.transaction(migrate)(db)
  return db
}

// Bump this when the schema changes, and add a step to `migrate` that brings
// the previous version up to it. Databases older than version 7 are dropped
// and created again.
const SCHEMA_VERSION = 10

/** Brings the schema up to SCHEMA_VERSION. Runs in a transaction. */
function migrate(database: Database.Database): void {
  const version = database.pragma('user_version', { simple: true }) as number
  if (version >= SCHEMA_VERSION) return

  if (version < 7) createSearchTables(database)
  if (version === 7) {
    database.exec(`
      ALTER TABLE posts ADD COLUMN like_count INTEGER;
      ALTER TABLE posts ADD COLUMN reply_count INTEGER;
    `)
  }
  // Version 9 adds the assistant's conversations.
  database.exec(`
    CREATE TABLE IF NOT EXISTS conversations (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      -- The messages the model needs, with tool calls and their results, as JSON.
      messages TEXT NOT NULL DEFAULT '[]',
      -- What the screen shows, as JSON.
      items TEXT NOT NULL DEFAULT '[]',
      created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
      updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
    );
  `)
  // Version 10 remembers the posts the assistant replied to, so it never
  // replies to one twice.
  database.exec(`
    CREATE TABLE IF NOT EXISTS replied_posts (
      url TEXT PRIMARY KEY,
      text TEXT NOT NULL,
      -- 'auto' for auto replies, 'approved' for replies the person approved.
      source TEXT NOT NULL,
      replied_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
    );
  `)

  database.pragma(`user_version = ${SCHEMA_VERSION}`)
}

/** Drops the tables from schemas older than version 7 and creates them as version 8 has them. */
function createSearchTables(database: Database.Database): void {
  // Settings stay: their shape hasn't changed.
  database.exec(`
    DROP TABLE IF EXISTS posts;
    DROP TABLE IF EXISTS threads;
    DROP TABLE IF EXISTS searches;

    CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );

    CREATE TABLE searches (
      id TEXT PRIMARY KEY,
      -- Names are unique, ignoring case.
      name TEXT NOT NULL UNIQUE COLLATE NOCASE,
      search_query TEXT NOT NULL DEFAULT '',
      search_filter TEXT NOT NULL,
      search_period TEXT NOT NULL DEFAULT '${TimeRange.ThreeDays}',
      -- What the person wants to see. The classification agent uses it.
      preference TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
    );

    CREATE TABLE posts (
      id INTEGER PRIMARY KEY,
      -- The search whose crawl found the post.
      search_id TEXT NOT NULL REFERENCES searches (id) ON DELETE CASCADE,
      -- The query and filter the crawl used.
      search_query TEXT NOT NULL,
      search_filter TEXT NOT NULL,
      -- The post's link, or its text when it has no link. Identifies the post
      -- within a search.
      post_key TEXT NOT NULL,
      url TEXT,
      text TEXT NOT NULL,
      -- When the post was published, from the page. Null when the page doesn't say.
      published_at TEXT,
      -- The like and reply counts when the post was found. Null when the page
      -- didn't say.
      like_count INTEGER,
      reply_count INTEGER,
      found_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
      -- The classification agent's answer: 1 when the post fits the preference,
      -- and null when it wasn't classified. Posts that don't fit aren't saved.
      match INTEGER,
      -- The preference the post was classified against, and the agent's reason.
      match_preference TEXT,
      match_reason TEXT,
      UNIQUE (search_id, post_key)
    );
  `)
}

interface SearchRow {
  id: string
  name: string
  search_query: string
  search_filter: SearchSettings['filter']
  search_period: SearchSettings['period']
  preference: string
}

const SEARCH_COLUMNS = 'id, name, search_query, search_filter, search_period, preference'

function toSearchRecord(row: SearchRow): SearchRecord {
  return {
    id: row.id,
    name: row.name,
    filters: {
      query: row.search_query,
      filter: row.search_filter,
      period: row.search_period,
      preference: row.preference
    }
  }
}

/** Returns every search, oldest first. */
export function listSearches(): SearchRecord[] {
  const rows = getDatabase()
    .prepare(`SELECT ${SEARCH_COLUMNS} FROM searches ORDER BY rowid`)
    .all() as SearchRow[]
  return rows.map(toSearchRecord)
}

/**
 * Creates a search with these filters. If a search with this name already
 * exists, ignoring case, returns that one unchanged instead.
 */
export function createSearch(name: string, filters: SearchSettings): SearchRecord {
  const database = getDatabase()
  database
    .prepare(
      `INSERT INTO searches (${SEARCH_COLUMNS})
       VALUES (?, ?, ?, ?, ?, ?)
       ON CONFLICT (name) DO NOTHING`
    )
    .run(randomUUID(), name, filters.query, filters.filter, filters.period, filters.preference)
  const row = database
    .prepare(`SELECT ${SEARCH_COLUMNS} FROM searches WHERE name = ?`)
    .get(name) as SearchRow
  return toSearchRecord(row)
}

/** Returns the search with this ID, or undefined when there's none. */
export function getSearch(id: string): SearchRecord | undefined {
  const row = getDatabase()
    .prepare(`SELECT ${SEARCH_COLUMNS} FROM searches WHERE id = ?`)
    .get(id) as SearchRow | undefined
  return row && toSearchRecord(row)
}

/**
 * Deletes a search and, through the foreign key, all its posts.
 *
 * @returns Whether the search existed.
 */
export function deleteSearch(id: string): boolean {
  return getDatabase().prepare('DELETE FROM searches WHERE id = ?').run(id).changes > 0
}

/** Saves a search's filters. Does nothing if the search doesn't exist. */
export function updateSearchSettings(id: string, filters: SearchSettings): void {
  getDatabase()
    .prepare(
      `UPDATE searches
       SET search_query = ?, search_filter = ?, search_period = ?, preference = ?
       WHERE id = ?`
    )
    .run(filters.query, filters.filter, filters.period, filters.preference, id)
}

/** Turns a stored post into the shape the window shows. */
export function toSearchResult(row: PostRow): SearchResult {
  return {
    id: row.post_key,
    text: row.text,
    url: row.url,
    publishedAt: row.published_at,
    likeCount: row.like_count,
    replyCount: row.reply_count,
    match:
      row.match === null || row.match_preference === null
        ? null
        : { matches: row.match === 1, preference: row.match_preference, reason: row.match_reason ?? '' }
  }
}

/** Returns a search's saved posts, in the order they were found. */
export function listPosts(searchId: string): SearchResult[] {
  const rows = getDatabase()
    .prepare('SELECT * FROM posts WHERE search_id = ? ORDER BY posts.id')
    .all(searchId) as PostRow[]
  return rows.map(toSearchResult)
}

/**
 * Saves posts a search's crawl found, with the query and filter it used.
 * Posts the search already has are skipped.
 *
 * @returns The posts that were new.
 */
export function savePosts(
  searchId: string,
  query: string,
  filter: SearchFilter,
  posts: SearchResult[]
): SearchResult[] {
  const database = getDatabase()
  const insert = database.prepare(`
    INSERT OR IGNORE INTO posts
      (search_id, search_query, search_filter, post_key, url, text, published_at,
       like_count, reply_count, match, match_preference, match_reason)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `)
  const insertAll = database.transaction((items: SearchResult[]) =>
    items.filter(
      ({ id, url, text, publishedAt, likeCount, replyCount, match }) =>
        insert.run(
          searchId,
          query,
          filter,
          id,
          url,
          text,
          publishedAt,
          likeCount,
          replyCount,
          match ? (match.matches ? 1 : 0) : null,
          match?.preference ?? null,
          match?.reason ?? null
        ).changes > 0
    )
  )
  return insertAll(posts)
}

/** Returns the posts the search hasn't saved yet. */
export function filterUnsavedPosts(searchId: string, posts: SearchResult[]): SearchResult[] {
  const exists = getDatabase().prepare('SELECT 1 FROM posts WHERE search_id = ? AND post_key = ?')
  return posts.filter((post) => !exists.get(searchId, post.id))
}

/** A post as the database stores it. */
export interface PostRow {
  id: number
  search_id: string
  search_query: string
  search_filter: string
  post_key: string
  url: string | null
  text: string
  published_at: string | null
  like_count: number | null
  reply_count: number | null
  found_at: string
  match: number | null
  match_preference: string | null
  match_reason: string | null
}

/**
 * Deletes one of a search's posts.
 *
 * @returns The deleted row, to pass to `restorePost`, or undefined when the
 *   search has no such post.
 */
export function deletePost(searchId: string, postKey: string): PostRow | undefined {
  const database = getDatabase()
  const row = database
    .prepare('SELECT * FROM posts WHERE search_id = ? AND post_key = ?')
    .get(searchId, postKey) as PostRow | undefined
  if (row) database.prepare('DELETE FROM posts WHERE id = ?').run(row.id)
  return row
}

/**
 * Puts a deleted post back, with its original ID when that's still free, so it
 * returns to its place in the list.
 *
 * @returns Whether the post was restored. It isn't when its search is gone or
 *   a crawl has saved the post again since.
 */
export function restorePost(row: PostRow): boolean {
  const database = getDatabase()
  const columns =
    'search_id, search_query, search_filter, post_key, url, text, published_at, ' +
    'like_count, reply_count, found_at, match, match_preference, match_reason'
  const values = [
    row.search_id,
    row.search_query,
    row.search_filter,
    row.post_key,
    row.url,
    row.text,
    row.published_at,
    row.like_count,
    row.reply_count,
    row.found_at,
    row.match,
    row.match_preference,
    row.match_reason
  ]
  const placeholders = values.map(() => '?').join(', ')
  try {
    const withId = database
      .prepare(`INSERT OR IGNORE INTO posts (id, ${columns}) VALUES (?, ${placeholders})`)
      .run(row.id, ...values)
    if (withId.changes > 0) return true
    const withoutId = database
      .prepare(`INSERT OR IGNORE INTO posts (${columns}) VALUES (${placeholders})`)
      .run(...values)
    return withoutId.changes > 0
  } catch {
    // The search was deleted, so the foreign key rejects the post.
    return false
  }
}

/** Returns a setting's value, or undefined when it isn't set. */
export function getSetting(key: string): string | undefined {
  const row = getDatabase().prepare('SELECT value FROM settings WHERE key = ?').get(key) as
    | { value: string }
    | undefined
  return row?.value
}

/** Saves a setting, or removes it when `value` is null. */
export function setSetting(key: string, value: string | null): void {
  const database = getDatabase()
  if (value === null) {
    database.prepare('DELETE FROM settings WHERE key = ?').run(key)
  } else {
    database
      .prepare(
        'INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT (key) DO UPDATE SET value = excluded.value'
      )
      .run(key, value)
  }
}

interface ConversationRow {
  id: string
  title: string
  messages: string
  items: string
  updated_at: string
}

/** A conversation as the assistant stores it. `messages` and `items` are saved as JSON. */
export interface StoredConversation<Message, Item> {
  id: string
  title: string
  messages: Message[]
  items: Item[]
  updatedAt: string
}

/** Returns every conversation's ID, title, and last change, most recently changed first. */
export function listConversations(): { id: string; title: string; updatedAt: string }[] {
  const rows = getDatabase()
    .prepare('SELECT id, title, updated_at FROM conversations ORDER BY updated_at DESC, rowid DESC')
    .all() as Pick<ConversationRow, 'id' | 'title' | 'updated_at'>[]
  return rows.map((row) => ({ id: row.id, title: row.title, updatedAt: row.updated_at }))
}

/** Returns the conversation with this ID, or undefined when there's none. */
export function getConversation<Message, Item>(
  id: string
): StoredConversation<Message, Item> | undefined {
  const row = getDatabase()
    .prepare('SELECT id, title, messages, items, updated_at FROM conversations WHERE id = ?')
    .get(id) as ConversationRow | undefined
  if (!row) return undefined
  return {
    id: row.id,
    title: row.title,
    messages: JSON.parse(row.messages),
    items: JSON.parse(row.items),
    updatedAt: row.updated_at
  }
}

/**
 * Saves a conversation, creating it when it's new, and marks it as changed now.
 *
 * @returns When it was saved, as an ISO 8601 string.
 */
export function saveConversation(conversation: {
  id: string
  title: string
  messages: unknown[]
  items: unknown[]
}): string {
  const updatedAt = new Date().toISOString()
  getDatabase()
    .prepare(
      `INSERT INTO conversations (id, title, messages, items, updated_at)
       VALUES (?, ?, ?, ?, ?)
       ON CONFLICT (id) DO UPDATE SET
         title = excluded.title,
         messages = excluded.messages,
         items = excluded.items,
         updated_at = excluded.updated_at`
    )
    .run(
      conversation.id,
      conversation.title,
      JSON.stringify(conversation.messages),
      JSON.stringify(conversation.items),
      updatedAt
    )
  return updatedAt
}

/**
 * Deletes a conversation.
 *
 * @returns Whether the conversation existed.
 */
export function deleteConversation(id: string): boolean {
  return getDatabase().prepare('DELETE FROM conversations WHERE id = ?').run(id).changes > 0
}

/** Whether the assistant replied to the post at `url` before. */
export function hasRepliedTo(url: string): boolean {
  return getDatabase().prepare('SELECT 1 FROM replied_posts WHERE url = ?').get(url) !== undefined
}

/** Remembers that the assistant replied to the post at `url`. */
export function recordReply(url: string, text: string, source: 'auto' | 'approved'): void {
  getDatabase()
    .prepare('INSERT OR IGNORE INTO replied_posts (url, text, source) VALUES (?, ?, ?)')
    .run(url, text, source)
}

/** Closes the database. The next call to `savePosts` opens it again. */
export function closeDatabase(): void {
  db?.close()
  db = undefined
}
