# Threads

Threads is a macOS desktop app for saved searches on [Threads](https://www.threads.com). You
save each search in the sidebar, run it in the Chrome window you already have open, and read the
results in the app.

The app runs searches in Google Chrome, in a Chrome profile of its own that it starts for you. You
sign in to Threads once in that profile, so you don't need an API key.

## Features

- Save searches in the sidebar.
- Give each search its own search query and result filter: **Top**, **Recent**, or **Profiles**.
- Run a search in a new Chrome tab, and stop it at any time.
- Read the results in the app, each with a link to its post.

Searches and their results are saved, so they're still there when you open the app again.

## Requirements

- macOS
- [Node.js](https://nodejs.org) 20.19 or later, or 22.12 or later
- Google Chrome in `/Applications` or `~/Applications` on macOS, or in its default install folder on
  Windows. To use a Chrome installed elsewhere, set the `CHROME_PATH` environment variable to its
  executable.

## Set up

1. Install the dependencies:

   ```sh
   npm install
   ```

   The `postinstall` script rebuilds `better-sqlite3` for Electron's version of Node.js. Run
   `npm install` again after you change the Electron version.

1. Start the app, and click a search's play button. The app opens a Chrome window
   with its own profile.
1. In that Chrome window, sign in to Threads. Chrome keeps the sign-in in the app's profile, so you
   only do this once.

## Run the app

Start the app in development mode, with hot reload for the interface:

```sh
npm run dev
```

To run a search:

1. In the sidebar, click **+**, enter a name for the search, and click **Add**.
1. In the filter bar on the right, enter a **Search query** and choose a **Filter**. If you leave
   the query empty, the search uses its name.
1. In the sidebar, click the play button next to the search.

The app opens the search in a new tab of its Chrome window and crawls it: it keeps scrolling and
saving new posts until you click the stop button that replaces the play button. Keep the tab
visible while it crawls, because Chrome slows down hidden tabs. The tab stays open after you stop.

If a crawl keeps running without posts, check its tab in Chrome. Threads might be asking you to
sign in.

To show or hide the sidebar, click the sidebar button at its top, or choose
**View > Toggle Sidebar** (Control-Command-S).

## Change settings

To open the settings page, click **Settings** at the bottom of the sidebar, or choose
**Threads > Settings…** (Command-Comma). Changes apply and save right away. The settings page
has its own sidebar of tabs in place of your searches. To go back, click **Done** or press Escape.

The **General** tab has these settings:

- **Language**: English, German, or Russian. By default, the app follows your macOS language.
- **Appearance**: light or dark. By default, the app follows your macOS appearance.

The tab also shows the app's version and the Electron, Chromium, and Node.js versions it runs on.

## Scripts

| Script | What it does |
| --- | --- |
| `npm run dev` | Starts the app in development mode. |
| `npm run build` | Type-checks the code and builds the app into `out/`. |
| `npm run preview` | Runs the built app from `out/`. |
| `npm run typecheck` | Type-checks the main, preload, and renderer code. |
| `npm run dist:mac` | Builds the app and packages it as `dist/Threads-<version>-arm64.dmg`. |
| `npm run dist:win` | Builds the app and packages it as `dist/Threads Setup <version>.exe`. |
| `npm run release <patch\|minor\|major>` | Bumps the version, tags it, and pushes it, which starts the release workflow. |

## Package for macOS

Run `npm run dist:mac`. electron-builder writes the disk image and the app bundle,
`dist/mac-arm64/Threads.app`, to `dist/`. Its settings are in the `build` field of `package.json`.

- The package doesn't include `.env`. In the packaged app, enter the DeepSeek API key in
  **Settings** instead.
- The build is for Apple silicon only. To support Intel Macs, add `x64` to `build.mac.target.arch`.
- The app isn't signed or notarized, so Gatekeeper blocks it on other Macs. To open it there,
  Control-click the app, and then choose **Open**. To sign it, you need a Developer ID
  Application certificate from an Apple Developer account. Then remove `"identity": null` from
  `build.mac` in `package.json`, so electron-builder looks for the certificate in your keychain.

## Package for Windows

Run `npm run dist:win`. You can run it on macOS: electron-builder writes the installer,
`dist/Threads Setup <version>.exe`, and the unpacked app, `dist/win-unpacked/`, to `dist/`. Its
settings are in `build.win` and `build.nsis` in `package.json`.

- The first build is slow, because electron-builder downloads Electron for Windows and the NSIS
  installer tools. Later builds reuse the downloads.
- The installer lets you choose the install folder.
- The build is for 64-bit Intel and AMD processors only. To support Windows on Arm, add `arm64` to
  `build.win.target.arch`.
- The build doesn't recompile `better-sqlite3`, because node-gyp can't compile it for Windows on a
  Mac. The app uses the Windows binary that ships with `better-sqlite3` instead. The package leaves
  out `node_modules/better-sqlite3/build/`, which holds the macOS binary from `postinstall`,
  because `better-sqlite3` loads that binary first when it exists.
- On Windows, the app looks for Chrome in `Program Files`, `Program Files (x86)`, and your local
  app data folder. `CHROME_PATH` overrides them.
- The package doesn't include `.env`. In the packaged app, enter the DeepSeek API key in
  **Settings** instead.
- The installer isn't signed, so Microsoft Defender SmartScreen warns you before it runs. To run it
  anyway, click **More info**, and then click **Run anyway**. To sign it, you need a code signing
  certificate. For how to set it up, see electron-builder's
  [Windows code signing](https://www.electron.build/code-signing-win) guide.

## Publish a release

The [Release](.github/workflows/release.yml) workflow builds the macOS and Windows installers on
GitHub-hosted runners and uploads them to a draft release on GitHub. Each runner compiles
`better-sqlite3` for its own platform.

1. Switch to `main`, and make sure it's up to date and has no uncommitted changes.
2. Run the release script with the part of the version to increase, `patch`, `minor`, or `major`:

   ```sh
   npm run release patch
   ```

   The script increases `version` in `package.json` and `package-lock.json`, for example from
   `0.1.0` to `0.1.1`. It commits the change as `Release v0.1.1`, creates the tag `v0.1.1`, and
   pushes the commit and the tag.

3. Wait for both jobs of the **Release** workflow to finish on the repository's **Actions** tab.
4. On the repository's **Releases** page, open the draft release, add release notes, and click
   **Publish release**.

The workflow fails if the tag doesn't match the version in `package.json`. To build a release
again, delete the draft release and the tag, and then push the tag again.

## How it works

The app has the usual three Electron parts:

- **Main process** (`src/main`): opens the window, handles requests from the interface, and
  controls Chrome over the [Chrome DevTools Protocol](https://chromedevtools.github.io/devtools-protocol/)
  (CDP).
- **Preload script** (`src/preload`): exposes a small, typed API to the interface as `window.api`.
- **Renderer** (`src/renderer`): the React interface. It runs sandboxed and can reach the main
  process only through `window.api`.

When you click a search's play button, the main process does the following:

1. Connects to the Chrome that uses the app's profile, in
   `~/Library/Application Support/threads/chrome-profile`. If that Chrome isn't running, the app
   starts it with `--remote-debugging-port=0` and connects through the address Chrome writes to
   `DevToolsActivePort` in the profile. Chrome allows remote debugging only for a profile other
   than your default one, which is why the app has its own.
1. Opens `https://www.threads.com/search?q=<query>&filter=<filter>` in a new tab.
1. Checks the page every 200 ms until elements matching
   `[data-pagelet^="threads_search_results_"]` appear. There's no time limit.
1. Until you stop it, repeats these steps:
   1. Reads each result's text and post link.
   1. Saves the posts that are new to the search, and sends them to the interface.
   1. Scrolls with the mouse wheel by a random distance, sometimes back up, and pauses for a
      random time.

The assistant works in its own Chrome tab. It gets the flows in `src/main/threads/flows.ts` as
tools: search, read posts, scroll, collect posts, and like a post. Tool calls run one at a time,
because they share the tab. Posts a tool finds show in the conversation as soon as they're found:
collecting reports each batch through `report()` while it scrolls. Before each like, the app asks you in the conversation, and the like
waits for your answer.

Searches, their posts, and your settings are stored in a SQLite database,
`~/Library/Application Support/threads/threads.db`. The interface shows posts as plain text. It
never renders HTML from the page.

The app's Chrome keeps running after you quit the app.

## Project structure

```text
src/
├── main/
│   ├── index.ts        # App and window setup
│   ├── ipc/            # Request handlers
│   ├── menu/           # The menu bar, with Settings in the app menu
│   ├── db/             # SQLite database: searches, posts, and settings
│   ├── settings/       # Appearance, language and main-process messages, and the LLM API key
│   ├── ai/             # Post classification and the assistant
│   ├── browser/        # Chrome: launcher, CDP client, page automation and flows, person-like scrolling
│   ├── threads/        # Threads pages: reading posts, finding buttons, and the flows agents use
│   └── crawler/        # The Chrome connection and the crawl that keeps a search running
├── preload/
│   └── index.ts        # window.api: invoke() and on()
├── renderer/src/
│   ├── App.tsx         # Layout and app state
│   ├── i18n.tsx        # Language provider and useI18n()
│   ├── search.ts       # Search data model
│   ├── components/     # Sidebar, filter bar, dialog, and other UI
│   ├── pages/          # Full pages, such as settings
│   └── styles/         # Light and dark themes
└── shared/
    ├── i18n/           # Languages, plural rules, and English, German, and Russian messages
    ├── appearance.ts   # Appearance values
    ├── ipc.ts          # IPC channel names and their types
    ├── search.ts       # Search filters, results, and crawl types
    └── searches.ts     # Saved search types and validation
```

## Add an IPC channel

All channels are declared in `src/shared/ipc.ts`. Refer to a channel through its constant, never
by its string.

To add a request from the interface to the main process:

1. In `src/shared/ipc.ts`, add the channel's name to `InvokeChannel`, and add its arguments and
   result to `InvokeContract`.
1. In `src/main/ipc/ipc.ts`, register a handler with `handle()`. Check the arguments at runtime,
   because they come from the renderer.
1. In the interface, call it with `window.api.invoke(InvokeChannel.YourChannel, ...args)`.

To add an event from the main process to the interface:

1. In `src/shared/ipc.ts`, add the channel's name to `EventChannel`, and add its payload to
   `EventContract`.
1. In the main process, send it with `send(window, EventChannel.YourChannel, payload)`.
1. In the interface, listen with `window.api.on(EventChannel.YourChannel, listener)`. The call
   returns a function that stops listening.

The preload script rejects any channel that isn't declared in `src/shared/ipc.ts`.

## Add a message

All interface text lives in `src/shared/i18n/`. To add a message:

1. Add it to `en.ts`. The English messages define the shape that the other languages must match.
1. Add the German translation to `de.ts` and the Russian one to `ru.ts`. The type check fails if
   either is missing.
1. In the renderer, read it with `const { t } = useI18n()`. In the main process, use `t()` from
   `src/main/settings/language.ts`.

For a count, use `plural()` from `src/shared/i18n/plural.ts`. Russian needs the `one`, `few`, and
`many` forms.

## Known issues

- `markitdown-ts` depends on `xlsx`, which has two high-severity advisories with no fix available.
  The app uses `markitdown-ts` only through `Page.toMarkdown()` in `src/main/browser/page.js`.
- `better-sqlite3` is built for Electron, so it doesn't load in plain Node.js. Use it from the main
  process only.
