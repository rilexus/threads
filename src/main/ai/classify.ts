import type { SearchResult } from '../../shared/search'
import { classifyBatch } from './agents'
import { getSearch } from '../db'

// How many posts go in one classifier request. Each request repeats the
// instructions and the preference, so bigger batches cost less per post.
const BATCH_SIZE = 15
// How many batches to classify at the same time.
const CONCURRENCY = 2
// How many times to send a batch again after its request fails.
const RETRIES = 1

/**
 * Classifies posts against the search's current preference. Does nothing when
 * the preference is empty. Saves nothing.
 *
 * Posts go to the agent in batches. A post the agent fails on, or leaves out
 * of its answer, stays unclassified. This never throws. When `signal`
 * cancels the work, the remaining posts stay unclassified too, so check
 * `signal.aborted` before using the results.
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

  const results: SearchResult[] = posts.map((post) => ({ ...post, match: null }))
  const batches: number[] = []
  for (let start = 0; start < posts.length; start += BATCH_SIZE) batches.push(start)
  let next = 0

  async function worker(): Promise<void> {
    while (next < batches.length) {
      const start = batches[next++]
      const batch = posts.slice(start, start + BATCH_SIZE)
      for (let attempt = 0; attempt <= RETRIES && !signal?.aborted; attempt++) {
        try {
          const answers = await classifyBatch({ posts: batch.map((post) => post.text), preference }, signal)
          answers.forEach((answer, i) => {
            if (answer) results[start + i] = { ...batch[i], match: { ...answer, preference } }
          })
          break
        } catch (error) {
          if (!signal?.aborted) {
            console.error(`Couldn't classify ${batch.length} posts (attempt ${attempt + 1}):`, error)
          }
        }
      }
    }
  }

  await Promise.all(Array.from({ length: Math.min(CONCURRENCY, batches.length) }, worker))
  return results
}
