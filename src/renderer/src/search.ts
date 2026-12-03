import type { SearchResult } from "../../shared/search";
import type { SearchRecord } from "../../shared/searches";

/** A search in the sidebar: what the database stores, plus its latest posts. */
export interface Search extends SearchRecord {
  /** Posts found by the last crawl, or null before the first one. */
  results: SearchResult[] | null;
}

export function fromRecord(record: SearchRecord): Search {
  return { ...record, results: null };
}

/** Adds the posts from `incoming` that `existing` doesn't have, keeping order. */
export function mergePosts(
  existing: SearchResult[] | null,
  incoming: SearchResult[],
): SearchResult[] {
  const ids = new Set(existing?.map((post) => post.id));
  return [...(existing ?? []), ...incoming.filter((post) => !ids.has(post.id))];
}

/**
 * Inserts a post at `index`, or at the end when `index` is out of range.
 * Returns the list unchanged when it already has the post, or null when the
 * list hasn't loaded, since loading will include the post.
 */
export function insertAt(
  posts: SearchResult[] | null,
  post: SearchResult,
  index: number,
): SearchResult[] | null {
  if (posts === null || posts.some((p) => p.id === post.id)) return posts;
  const at = index >= 0 && index <= posts.length ? index : posts.length;
  return [...posts.slice(0, at), post, ...posts.slice(at)];
}
