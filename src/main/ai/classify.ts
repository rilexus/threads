import type { SearchResult } from '../../shared/search'
import { classifyPost } from './agents'
import { getSearch } from '../db'

// How many posts to classify at the same time.
const CONCURRENCY = 4

/**
 * Classifies posts against the search's current preference. Does nothing when
 * the preference is empty. Saves nothing.
 *
 * A post the agent fails on stays unclassified. This never throws for a
 * single post. When `signal` cancels the work, the remaining posts stay
 * unclassified too, so check `signal.aborted` before using the results.
 *
 * @returns The posts, each with its classification or null.
 */
export async function classifyPosts(
  searchId: string,
  posts: SearchResult[],
  signal: AbortSignal
): Promise<SearchResult[]> {
  // Read the preference for each batch, so edits during a crawl apply to the
  // next posts it finds.
  const preference = getSearch(searchId)?.filters.preference.trim() ?? ''
  return classifyAgainst(preference, posts, signal)
}

/**
 * Classifies posts against a description of the posts someone wants. Does
 * nothing when the description is empty. Works like `classifyPosts`.
 *
 * @returns The posts, each with its classification or null.
 */
export async function classifyAgainst(
  preference: string,
  posts: SearchResult[],
  signal: AbortSignal | undefined
): Promise<SearchResult[]> {
  preference = preference.trim()
  if (!preference) return posts.map((post) => ({ ...post, match: null }))

  const results: SearchResult[] = new Array(posts.length)
  let next = 0

  async function worker(): Promise<void> {
    while (next < posts.length) {
      const index = next++
      const post = posts[index]
      results[index] = { ...post, match: null }
      if (signal?.aborted) continue
      try {
        const { matches, reason } = await classifyPost({ post: post.text, preference }, signal)
        results[index] = { ...post, match: { matches, preference, reason } }
      } catch (error) {
        if (!signal?.aborted) console.error(`Couldn't classify post ${post.id}:`, error)
      }
    }
  }

  await Promise.all(Array.from({ length: Math.min(CONCURRENCY, posts.length) }, worker))
  return results
}
