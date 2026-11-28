import { plural } from './plural'

const posts = (count: number): string =>
  plural('en', count, { one: `${count} post`, other: `${count} posts` })

/**
 * The English messages. They define the shape that every other language's
 * messages must match.
 */
export const en = {
  sidebar: {
    title: 'Threads',
    newThread: 'New search',
    play: (name: string) => `Search Threads for “${name}”`,
    stop: (name: string) => `Stop the search for “${name}”`,
    delete: (name: string) => `Delete “${name}”`,
    show: 'Show sidebar',
    hide: 'Hide sidebar',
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
  },
  menu: {
    settings: 'Settings…',
    view: 'View',
    toggleSidebar: 'Toggle Sidebar',
  },
  searchDialog: {
    title: 'New search',
    threadLabel: 'Thread',
    placeholder: 'For example, electron',
    cancel: 'Cancel',
    add: 'Add',
  },
  deleteDialog: {
    title: (name: string) => `Delete “${name}”?`,
    message: "The thread and all its saved posts will be deleted. You can't undo this.",
    cancel: 'Cancel',
    confirm: 'Delete',
  },
  filterBar: {
    title: 'Filters',
    show: 'Show filters',
    hide: 'Hide filters',
    noThread: 'Select a thread to set its filters.',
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
  },
  results: {
    noThread: 'Select a thread, then click its play button to crawl Threads.',
    waiting: (name: string) => `Waiting for posts for “${name}”…`,
    loading: (name: string) => `Loading posts for “${name}”…`,
    empty: (name: string) => `“${name}” has no posts yet. Click its play button to crawl Threads.`,
    count: posts,
    crawling: (count: number) => `${posts(count)}. Crawling for more: click stop to finish.`,
    listLabel: (name: string) => `Posts for ${name}`,
    noText: 'This result has no text.',
    openPost: 'Open post',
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
    loadThreadsFailed: (reason: string) => `Couldn't load your threads: ${reason}`,
    saveThreadFailed: (reason: string) => `Couldn't save the thread: ${reason}`,
    saveFiltersFailed: (reason: string) => `Couldn't save the filters: ${reason}`,
    loadPostsFailed: (reason: string) => `Couldn't load the thread's posts: ${reason}`,
    deletePostFailed: (reason: string) => `Couldn't delete the post: ${reason}`,
    threadDeleted: (name: string) => `Deleted “${name}”.`,
    deleteThreadFailed: (reason: string) => `Couldn't delete the thread: ${reason}`,
    restorePostFailed: "Couldn't restore the post. Its thread may have been deleted, or a crawl saved it again.",
  },
  // Messages from the main process.
  errors: {
    chromeNotFound:
      "Couldn't find Google Chrome. Install it in the Applications folder, and then try again.",
    chromeLaunchFailed: "Chrome didn't start. Try again.",
    chromeConnectFailed: (port: string) =>
      `Couldn't connect to Chrome on port ${port}. Quit the app's Chrome window, and then try again.`,
    threadMissing: 'This thread no longer exists.',
    tabClosed: 'The search tab was closed, so the crawl ended.',
    tabClosedBeforeResults: 'The search tab was closed before its results loaded.',
  },
}

export type Messages = typeof en
