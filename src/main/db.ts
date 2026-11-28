import { randomUUID } from 'node:crypto'
import { join } from 'node:path'
import Database from 'better-sqlite3'
import { app } from 'electron'
import { TimeRange, type SearchFilter, type SearchResult } from '../shared/search'
import type { ThreadFilters, ThreadRecord } from '../shared/threads'

let db: Database.Database | undefined

// Bump this and add a step to `migrate` when the schema changes.
const SCHEMA_VERSION = 4

const CREATE_POSTS = `
  CREATE TABLE posts (
    id INTEGER PRIMARY KEY,
    -- The thread whose crawl found the post. Null only for posts saved before
    -- posts belonged to threads that no thread matched.
    thread_id TEXT REFERENCES threads (id) ON DELETE CASCADE,
    -- The query and filter the crawl used.
    search_query TEXT NOT NULL,
    search_filter TEXT NOT NULL,
    -- The post's link, or its text when it has no link. Identifies the post
    -- within a thread.
    post_key TEXT NOT NULL,
    url TEXT,
    text TEXT NOT NULL,
    -- When the post was published, from the page. Null when the page doesn't say.
    published_at TEXT,
    found_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
    UNIQUE (thread_id, post_key)
  )
`

/** Opens the app's database in its user data folder, creating it on first use. */
function getDatabase(): Database.Database {
  if (db) return db

  db = new Database(join(app.getPath('userData'), 'threads.db'))
  db.pragma('journal_mode = WAL')
  db.pragma('foreign_keys = ON')
  db.transaction(migrate)(db)
  return db
}

/** Brings the schema up to SCHEMA_VERSION. Runs in a transaction. */
function migrate(database: Database.Database): void {
  const version = database.pragma('user_version', { simple: true }) as number
  if (version >= SCHEMA_VERSION) return

  database.exec(`
    CREATE TABLE IF NOT EXISTS threads (
      id TEXT PRIMARY KEY,
      -- Names are unique, ignoring case.
      name TEXT NOT NULL UNIQUE COLLATE NOCASE,
      search_query TEXT NOT NULL DEFAULT '',
      search_filter TEXT NOT NULL,
      search_period TEXT NOT NULL DEFAULT '${TimeRange.ThreeDays}',
      created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
    )
  `)

  database.exec(`
    CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    )
  `)

  const postColumns = database.pragma('table_info(posts)') as { name: string }[]
  if (postColumns.length === 0) {
    database.exec(CREATE_POSTS)
  } else if (!postColumns.some((column) => column.name === 'thread_id')) {
    // Posts from before they belonged to threads. Give each one the thread
    // that searches for the same query and filter. A thread with an empty
    // query searches for its name.
    database.exec(`
      ALTER TABLE posts RENAME TO posts_before_threads;
      ${CREATE_POSTS};
      INSERT OR IGNORE INTO posts
        (thread_id, search_query, search_filter, post_key, url, text, found_at)
      SELECT
        (SELECT t.id FROM threads t
          WHERE t.search_filter = old.search_filter
            AND (t.search_query = old.search_query
              OR (t.search_query = '' AND t.name = old.search_query))
          ORDER BY t.rowid LIMIT 1),
        old.search_query, old.search_filter, old.post_key, old.url, old.text, old.found_at
      FROM posts_before_threads old
      ORDER BY old.id;
      DROP TABLE posts_before_threads;
    `)
  }

  // Version 4: threads have a time range, and posts a publish date.
  const hasColumn = (table: string, column: string) =>
    (database.pragma(`table_info(${table})`) as { name: string }[]).some((c) => c.name === column)
  if (!hasColumn('threads', 'search_period')) {
    database.exec(
      `ALTER TABLE threads ADD COLUMN search_period TEXT NOT NULL DEFAULT '${TimeRange.ThreeDays}'`
    )
  }
  if (!hasColumn('posts', 'published_at')) {
    database.exec('ALTER TABLE posts ADD COLUMN published_at TEXT')
  }

  database.pragma(`user_version = ${SCHEMA_VERSION}`)
}

interface ThreadRow {
  id: string
  name: string
  search_query: string
  search_filter: ThreadFilters['filter']
  search_period: ThreadFilters['period']
}

function toThreadRecord(row: ThreadRow): ThreadRecord {
  return {
    id: row.id,
    name: row.name,
    filters: { query: row.search_query, filter: row.search_filter, period: row.search_period }
  }
}

/** Returns every thread, oldest first. */
export function listThreads(): ThreadRecord[] {
  const rows = getDatabase()
    .prepare('SELECT id, name, search_query, search_filter, search_period FROM threads ORDER BY rowid')
    .all() as ThreadRow[]
  return rows.map(toThreadRecord)
}

/**
 * Creates a thread with these filters. If a thread with this name already
 * exists, ignoring case, returns that one unchanged instead.
 */
export function createThread(name: string, filters: ThreadFilters): ThreadRecord {
  const database = getDatabase()
  database
    .prepare(
      `INSERT INTO threads (id, name, search_query, search_filter, search_period)
       VALUES (?, ?, ?, ?, ?)
       ON CONFLICT (name) DO NOTHING`
    )
    .run(randomUUID(), name, filters.query, filters.filter, filters.period)
  const row = database
    .prepare('SELECT id, name, search_query, search_filter, search_period FROM threads WHERE name = ?')
    .get(name) as ThreadRow
  return toThreadRecord(row)
}

/** Returns the thread with this ID, or undefined when there's none. */
export function getThread(id: string): ThreadRecord | undefined {
  const row = getDatabase()
    .prepare('SELECT id, name, search_query, search_filter, search_period FROM threads WHERE id = ?')
    .get(id) as ThreadRow | undefined
  return row && toThreadRecord(row)
}

/**
 * Deletes a thread and, through the foreign key, all its posts.
 *
 * @returns Whether the thread existed.
 */
export function deleteThread(id: string): boolean {
  return getDatabase().prepare('DELETE FROM threads WHERE id = ?').run(id).changes > 0
}

/** Saves a thread's filters. Does nothing if the thread doesn't exist. */
export function updateThreadFilters(id: string, filters: ThreadFilters): void {
  getDatabase()
    .prepare(
      'UPDATE threads SET search_query = ?, search_filter = ?, search_period = ? WHERE id = ?'
    )
    .run(filters.query, filters.filter, filters.period, id)
}

/** Returns a thread's saved posts, in the order they were found. */
export function listPosts(threadId: string): SearchResult[] {
  return getDatabase()
    .prepare(
      `SELECT post_key AS id, text, url, published_at AS publishedAt
       FROM posts WHERE thread_id = ? ORDER BY posts.id`
    )
    .all(threadId) as SearchResult[]
}

/**
 * Saves posts a thread's crawl found, with the query and filter it used.
 * Posts the thread already has are skipped.
 *
 * @returns The posts that were new.
 */
export function savePosts(
  threadId: string,
  query: string,
  filter: SearchFilter,
  posts: SearchResult[]
): SearchResult[] {
  const database = getDatabase()
  const insert = database.prepare(`
    INSERT OR IGNORE INTO posts
      (thread_id, search_query, search_filter, post_key, url, text, published_at)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `)
  const insertAll = database.transaction((items: SearchResult[]) =>
    items.filter(
      (post) => insert.run(threadId, query, filter, post.id, post.url, post.text, post.publishedAt)
          .changes > 0
    )
  )
  return insertAll(posts)
}

/** A post as the database stores it. */
export interface PostRow {
  id: number
  thread_id: string | null
  search_query: string
  search_filter: string
  post_key: string
  url: string | null
  text: string
  published_at: string | null
  found_at: string
}

/**
 * Deletes one of a thread's posts.
 *
 * @returns The deleted row, to pass to `restorePost`, or undefined when the
 *   thread has no such post.
 */
export function deletePost(threadId: string, postKey: string): PostRow | undefined {
  const database = getDatabase()
  const row = database
    .prepare('SELECT * FROM posts WHERE thread_id = ? AND post_key = ?')
    .get(threadId, postKey) as PostRow | undefined
  if (row) database.prepare('DELETE FROM posts WHERE id = ?').run(row.id)
  return row
}

/**
 * Puts a deleted post back, with its original ID when that's still free, so it
 * returns to its place in the list.
 *
 * @returns Whether the post was restored. It isn't when its thread is gone or
 *   a crawl has saved the post again since.
 */
export function restorePost(row: PostRow): boolean {
  const database = getDatabase()
  const columns =
    'thread_id, search_query, search_filter, post_key, url, text, published_at, found_at'
  const values = [
    row.thread_id,
    row.search_query,
    row.search_filter,
    row.post_key,
    row.url,
    row.text,
    row.published_at,
    row.found_at
  ]
  try {
    const withId = database
      .prepare(`INSERT OR IGNORE INTO posts (id, ${columns}) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`)
      .run(row.id, ...values)
    if (withId.changes > 0) return true
    const withoutId = database
      .prepare(`INSERT OR IGNORE INTO posts (${columns}) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`)
      .run(...values)
    return withoutId.changes > 0
  } catch {
    // The thread was deleted, so the foreign key rejects the post.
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

/** Closes the database. The next call to `savePosts` opens it again. */
export function closeDatabase(): void {
  db?.close()
  db = undefined
}
