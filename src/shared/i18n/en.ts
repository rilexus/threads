import { plural } from './plural'

const posts = (count: number): string =>
  plural('en', count, { one: `${count} post`, other: `${count} posts` })

/**
 * The English messages. They define the shape that every other language's
 * messages must match.
 */
export const en = {
  sidebar: {
    title: 'Searches',
    newSearch: 'New search',
    play: (name: string) => `Search Threads for “${name}”`,
    stop: (name: string) => `Stop the search for “${name}”`,
    delete: (name: string) => `Delete “${name}”`,
    show: 'Show sidebar',
    hide: 'Hide sidebar',
    resize: 'Resize sidebar',
    settings: 'Settings',
  },
  settings: {
    title: 'Settings',
    done: 'Done',
    general: 'General',
    language: 'Language',
    systemLanguage: 'System',
    appearance: 'Appearance',
    system: 'System',
    light: 'Light',
    dark: 'Dark',
    appearanceHint: "System matches your Mac's light or dark appearance.",
    about: 'About',
    version: (version: string) => `Version ${version}`,
    builtWith: 'Built with',
    saveFailed: (reason: string) => `Couldn't save the setting: ${reason}`,
    ai: 'AI filtering',
    llmKey: 'DeepSeek API key',
    llmKeyPlaceholder: 'sk-…',
    llmKeySavedPlaceholder: 'Key saved. Enter a new key to replace it.',
    llmKeyHint: 'AI uses this key to compare posts against your preference. The key is encrypted and stays on this Mac.',
    saveKey: 'Save',
    removeKey: 'Remove',
    keySaved: 'API key saved.',
    keyRemoved: 'API key removed.',
  },
  menu: {
    settings: 'Settings…',
    view: 'View',
    toggleSidebar: 'Toggle Sidebar',
  },
  searchDialog: {
    title: 'New search',
    nameLabel: 'Name',
    placeholder: 'For example, electron',
    cancel: 'Cancel',
    add: 'Add',
  },
  deleteDialog: {
    title: (name: string) => `Delete “${name}”?`,
    message: "The search and all its saved posts will be deleted. You can't undo this.",
    cancel: 'Cancel',
    confirm: 'Delete',
  },
  filterBar: {
    title: 'Filters',
    show: 'Show filters',
    hide: 'Hide filters',
    resize: 'Resize filters',
    noSearch: 'Select a search to set its filters.',
    query: 'Search query',
    filter: 'Filter',
    top: 'Top',
    recent: 'Recent',
    profiles: 'Profiles',
    period: 'Time range',
    day: '1 day',
    threeDays: '3 days',
    week: '7 days',
    month: '1 month',
    allTime: 'All',
    preference: 'Preference',
    preferencePlaceholder: 'For example: hands-on tips about TypeScript, no job ads',
    preferenceHint: 'Describe the posts you want to see. AI compares each post against it.',
  },
  results: {
    noSearch: 'Select a search, then click its play button to crawl Threads.',
    waiting: (name: string) => `Waiting for posts for “${name}”…`,
    loading: (name: string) => `Loading posts for “${name}”…`,
    empty: (name: string) => `“${name}” has no posts yet. Click its play button to crawl Threads.`,
    count: posts,
    crawling: (count: number) => `${posts(count)}. Crawling for more: click stop to finish.`,
    listLabel: (name: string) => `Posts for ${name}`,
    noText: 'This result has no text.',
    openPost: 'Open post',
    likes: (count: number) => plural('en', count, { one: `${count} like`, other: `${count} likes` }),
    replies: (count: number) =>
      plural('en', count, { one: `${count} reply`, other: `${count} replies` }),
    hidden: (count: number) =>
      plural('en', count, {
        one: `${count} older post hidden`,
        other: `${count} older posts hidden`,
      }),
    noneInRange: (name: string) =>
      `“${name}” has no posts in this time range. Choose a longer range to see older ones.`,
    deletePost: 'Delete post',
    postDeleted: 'Post deleted.',
    undo: 'Undo',
    dismiss: 'Dismiss',
  },
  status: {
    threadsOpen: 'Threads is open in Chrome.',
    crawlStopped: (query: string, found: number, saved: number) =>
      `Stopped crawling “${query}”. Found ${posts(found)}, ${saved} of them new and saved.`,
    loadSearchesFailed: (reason: string) => `Couldn't load your searches: ${reason}`,
    saveSearchFailed: (reason: string) => `Couldn't save the search: ${reason}`,
    saveFiltersFailed: (reason: string) => `Couldn't save the filters: ${reason}`,
    loadPostsFailed: (reason: string) => `Couldn't load the search's posts: ${reason}`,
    deletePostFailed: (reason: string) => `Couldn't delete the post: ${reason}`,
    searchDeleted: (name: string) => `Deleted “${name}”.`,
    deleteSearchFailed: (reason: string) => `Couldn't delete the search: ${reason}`,
    restorePostFailed: "Couldn't restore the post. Its search may have been deleted, or a crawl saved it again.",
  },
  // Messages from the main process.
  errors: {
    chromeNotFound:
      "Couldn't find Google Chrome. Install Chrome, and then try again.",
    chromeLaunchFailed: "Chrome didn't start. Try again.",
    chromeConnectFailed: (port: string) =>
      `Couldn't connect to Chrome on port ${port}. Quit the app's Chrome window, and then try again.`,
    searchMissing: 'This search no longer exists.',
    tabClosed: 'The search tab was closed, so the crawl ended.',
    tabClosedBeforeResults: 'The search tab was closed before its results loaded.',
  },
}

export type Messages = typeof en
