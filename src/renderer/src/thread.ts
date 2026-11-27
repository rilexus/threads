import { SearchFilter, type SearchResult } from "../../shared/search";
import type { Filters } from "./components/FilterBar";

/** A thread in the sidebar, with its own filters. */
export interface Thread {
  id: string;
  name: string;
  filters: Filters;
  /** Results of the last search, or null before the first one. */
  results: SearchResult[] | null;
}

export function createThread(name: string): Thread {
  return {
    id: crypto.randomUUID(),
    name,
    filters: { query: "", filter: SearchFilter.Top },
    results: null,
  };
}
