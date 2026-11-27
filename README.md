# Threads

Threads is a macOS desktop app for saved searches on [Threads](https://www.threads.com). You
save each search as a *thread*, run it in the Chrome window you already have open, and read the
results in the app.

The app runs searches in your own Chrome with your own sign-in, so you don't need an API key or a
separate browser profile.

## Features

- Save searches as threads in the sidebar.
- Give each thread its own search query and result filter: **Top**, **Recent**, or **Profiles**.
- Run a thread's search in a new Chrome tab, and stop it at any time.
- Read the results in the app, each with a link to its post.

Threads and their results are kept in memory only, so they're gone when you quit the app.

## Requirements

- macOS
- [Node.js](https://nodejs.org) 20.19 or later, or 22.12 or later
- Google Chrome, signed in to Threads

## Set up

1. Install the dependencies:

   ```sh
   npm install
   ```

   The `postinstall` script rebuilds `better-sqlite3` for Electron's version of Node.js. Run
   `npm install` again after you change the Electron version.

1. In Chrome, open `chrome://inspect/#remote-debugging` and allow remote debugging.

   Chrome then accepts connections from the app. The first time the app connects, Chrome asks you
   to approve it. The app keeps that connection until Chrome restarts.

## Run the app

Start the app in development mode, with hot reload for the interface:

```sh
npm run dev
```

To run a search:

1. In the sidebar, click **+**, enter a name for the thread, and click **Add**.
1. In the filter bar on the right, enter a **Search query** and choose a **Filter**. If you leave
   the query empty, the search uses the thread's name.
1. In the sidebar, click the play button next to the thread.

The app opens the search in a new Chrome tab and waits until the results load. To cancel a search,
click the stop button that replaces the play button. The tab stays open in Chrome either way.

If a search keeps running without results, check its tab in Chrome. Threads might be asking you to
sign in.

## Scripts

| Script | What it does |
| --- | --- |
| `npm run dev` | Starts the app in development mode. |
| `npm run build` | Type-checks the code and builds the app into `out/`. |
| `npm run preview` | Runs the built app from `out/`. |
| `npm run typecheck` | Type-checks the main, preload, and renderer code. |

## How it works

The app has the usual three Electron parts:

- **Main process** (`src/main`): opens the window, handles requests from the interface, and
  controls Chrome over the [Chrome DevTools Protocol](https://chromedevtools.github.io/devtools-protocol/)
  (CDP).
- **Preload script** (`src/preload`): exposes a small, typed API to the interface as `window.api`.
- **Renderer** (`src/renderer`): the React interface. It runs sandboxed and can reach the main
  process only through `window.api`.

When you run a search, the main process does the following:

1. Connects to Chrome through the address that Chrome writes to `DevToolsActivePort` in its
   profile folder.
1. Opens `https://www.threads.com/search?q=<query>&filter=<filter>` in a new tab.
1. Checks the page every 200 ms until elements matching
   `[data-pagelet^="threads_search_results_"]` appear.
1. Waits until the number of results stays the same for 1 second, or 5 seconds at most.
1. Reads each result's text and post link, and sends them to the interface.

The interface shows results as plain text. It never renders HTML from the page.

## Project structure

```text
src/
├── main/
│   ├── index.ts        # App and window setup
│   ├── ipc.ts          # Request handlers
│   ├── chrome.ts       # Chrome connection and Threads search
│   └── lib/            # CDP client, browser and page automation, workflow tools
├── preload/
│   └── index.ts        # window.api: invoke() and on()
├── renderer/src/
│   ├── App.tsx         # Layout and app state
│   ├── thread.ts       # Thread data model
│   ├── components/     # Sidebar, filter bar, top bar, dialog, and other UI
│   └── styles/         # Light and dark themes
└── shared/
    ├── ipc.ts          # IPC channel names and their types
    └── search.ts       # Search filters and the search result type
```

## Add an IPC channel

All channels are declared in `src/shared/ipc.ts`. Refer to a channel through its constant, never
by its string.

To add a request from the interface to the main process:

1. In `src/shared/ipc.ts`, add the channel's name to `InvokeChannel`, and add its arguments and
   result to `InvokeContract`.
1. In `src/main/ipc.ts`, register a handler with `handle()`. Check the arguments at runtime,
   because they come from the renderer.
1. In the interface, call it with `window.api.invoke(InvokeChannel.YourChannel, ...args)`.

To add an event from the main process to the interface:

1. In `src/shared/ipc.ts`, add the channel's name to `EventChannel`, and add its payload to
   `EventContract`.
1. In the main process, send it with `send(window, EventChannel.YourChannel, payload)`.
1. In the interface, listen with `window.api.on(EventChannel.YourChannel, listener)`. The call
   returns a function that stops listening.

The preload script rejects any channel that isn't declared in `src/shared/ipc.ts`.

## Use Brave instead of Chrome

The browser library also supports Brave. In `src/main/chrome.ts`, change
`new Browser({ browser: 'chrome' })` to `new Browser({ browser: 'brave' })`, and then allow remote
debugging at `brave://inspect/#remote-debugging`.

## Known issues

- `markitdown-ts` depends on `xlsx`, which has two high-severity advisories with no fix available.
  The app uses `markitdown-ts` only through `Page.toMarkdown()` in `src/main/lib/page.js`.
- `better-sqlite3` is built for Electron, so it doesn't load in plain Node.js. Use it from the main
  process only.
