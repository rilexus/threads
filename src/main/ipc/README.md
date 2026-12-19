# IPC handlers

This module connects the renderer (the interface) to the main process. It registers a handler
for every request the renderer can send, and it gives the main process a typed way to send
events to a window.

The channels, with their arguments, results, and payloads, are declared in
[`src/shared/ipc.ts`](../../shared/ipc.ts). This module implements that contract. The preload
script ([`src/preload/index.ts`](../../preload/index.ts)) exposes it to the renderer as
`window.api`.

```text
Renderer                     Preload                      Main (this module)
window.api.invoke(ch, ...) → checks ch is declared →      handler validates args, does the work
window.api.on(ch, fn)      ← drops the event object ←     send(window, ch, payload)
```

## Exports

| Export | Description |
| --- | --- |
| `registerIpcHandlers()` | Registers every request handler. Call it once, after the app is ready and before you open a window. |
| `send(window, channel, payload)` | Sends a typed event to one window's renderer. Does nothing when the window is already closed. |

The module also defines a private `handle(channel, handler)` helper. It wraps
`ipcMain.handle()` so the handler's arguments and return value are typed from the contract.

## Requests

Each handler receives the `IpcMainInvokeEvent` first, then the arguments the renderer passed.
Whatever the handler returns, or the promise it returns resolves to, becomes the result of
`window.api.invoke()` in the renderer.

### App and window

| Channel | Arguments | Result | Behavior |
| --- | --- | --- | --- |
| `AppGetInfo` | None | `AppInfo` | Returns the app's name, version, and platform. |
| `WindowSetTitle` | `title` | `void` | Sets the title of the window that sent the request. |

### Browser and crawling

| Channel | Arguments | Result | Behavior |
| --- | --- | --- | --- |
| `BrowserOpenThreads` | None | `void` | Opens Threads in a new tab of the app-managed Chrome window. |
| `BrowserSearchThreads` | `searchId`, `query`, `filter`, `period` | `CrawlSummary` | Starts a crawl for a search that exists. Resolves only when the crawl stops. New posts arrive as `SearchPostsFound` events while it runs. |
| `BrowserStopSearch` | `searchId` | `void` | Stops the search's crawl, if one is running. |

`BrowserSearchThreads` sends `SearchPostsFound` only to the window that started the crawl, and
stops sending once that window closes. The crawl itself keeps going until it's stopped.

### Searches and posts

| Channel | Arguments | Result | Behavior |
| --- | --- | --- | --- |
| `SearchesList` | None | `SearchRecord[]` | Lists every saved search. |
| `SearchesCreate` | `name` | `SearchRecord` | Creates a search with default settings: Top, 3 days, no preference. Returns the existing search when one has the same name, ignoring case. |
| `SearchesUpdateSettings` | `id`, `filters` | `void` | Saves a search's query, filter, time range, and preference. |
| `SearchesDelete` | `searchId` | `void` | Stops the search's crawl, then deletes the search and its posts. |
| `SearchesListPosts` | `searchId` | `SearchResult[]` | Lists the search's saved posts. |
| `PostsDelete` | `searchId`, `postId` | `string \| null` | Deletes a post and returns an undo token, or null when the search has no such post. |
| `PostsRestore` | `undoToken` | `SearchResult \| null` | Restores a deleted post, or returns null when it can't. |

### Settings

| Channel | Arguments | Result | Behavior |
| --- | --- | --- | --- |
| `SettingsGetLanguage` | None | `LanguageState` | Returns the saved language setting and the language in use. |
| `SettingsSetLanguage` | `Language \| null` | `LanguageState` | Saves the language and rebuilds the app menu in it. Pass null to follow the system language. |
| `SettingsGetAppearance` | None | `Appearance` | Returns the saved appearance. |
| `SettingsSetAppearance` | `Appearance` | `Appearance` | Saves and applies the appearance. |
| `SettingsGetLlmKey` | None | `LlmKeyState` | Reports whether an LLM API key is saved. |
| `SettingsSetLlmKey` | `string \| null` | `LlmKeyState` | Saves the key, encrypted, or removes it when you pass null. |
| `SettingsGetAutoReply` | None | `AutoReplySettings` | Returns whether auto reply is on, and its reply text. |
| `SettingsSetAutoReply` | `AutoReplySettings` | `void` | Saves the auto-reply settings. With auto reply on and a text, the assistant replies to every post a tool call finds, without asking, and skips posts it replied to before. With `vary` on, each reply is reworded a little first; a variation that drops a link, email, @handle, or number is replaced by the original text. |

### Assistant

| Channel | Arguments | Result | Behavior |
| --- | --- | --- | --- |
| `AgentSend` | `conversationId`, `message` | `string` | Sends a message to the assistant in a conversation and resolves with its reply, after every tool call it makes. A new ID starts a new conversation; the renderer makes the IDs. Rejects when a reply is already running, when the model request fails, or when the reply is stopped. |
| `AgentStop` | None | `void` | Stops the reply in progress. Open questions count as no. |
| `AgentReset` | None | `void` | Stops the assistant and leaves the conversation, which stays saved. |
| `AgentAnswer` | `requestId`, `allowed` | `void` | Answers an `AgentConfirm` event. Anything but `true` counts as no. |
| `AgentConversationsList` | None | `ConversationSummary[]` | Returns the saved conversations, most recently changed first. |
| `AgentConversationOpen` | `conversationId` | `Conversation \| null` | Stops the reply in progress and makes the conversation the current one, so the next message continues it. Returns null when there's no such conversation. |
| `AgentConversationDelete` | `conversationId` | `void` | Deletes a conversation. Stops its reply when it's the current one. |

Main saves the conversation, with the model's messages and what the screen shows, when a
message is sent and again when its reply ends. It sends `AgentConversationSaved` with the
conversation's summary each time.

While a reply runs, main sends these events to the window that sent the message:

- `AgentActivity` when a tool call starts and when it ends.
- `AgentPostsFound` with posts a tool call found, as soon as it finds them. Each post comes
  once per call.
- `AgentConfirm` when the assistant wants to like or reply to a post. The action waits until
  the renderer answers with `AgentAnswer`. A reply's request carries the exact text to post.

## Validation and errors

Treat every argument from the renderer as untrusted. TypeScript types don't exist at runtime,
so each handler checks its arguments before it uses them:

- IDs and tokens must be strings.
- Enum values, such as filters, time ranges, languages, and appearances, go through the `is…()`
  guards in `src/shared/`.
- Search names must be 1 to `MAX_SEARCH_NAME_LENGTH` characters after trimming.
- LLM API keys must be 1 to `MAX_LLM_KEY_LENGTH` characters after trimming.
- Assistant messages must be 1 to `MAX_AGENT_MESSAGE_LENGTH` characters after trimming.
- Auto-reply settings must pass `isAutoReplySettings`: two booleans and a text of at most
  `MAX_REPLY_LENGTH` characters.
- Conversation IDs must pass `isConversationId`: 1 to `MAX_CONVERSATION_ID_LENGTH` letters,
  digits, underscores, and dashes.

A handler reports a problem by throwing. Electron then rejects the renderer's promise with an
error whose message includes the thrown message. Messages that people can see, such as
`errors.searchMissing`, come from `t()`, so they're in the app's language. Messages for
programming mistakes stay in English.

## State and side effects

- **Undo tokens live in memory.** `PostsDelete` keeps each deleted post in a map, keyed by a
  random token. `PostsRestore` removes the entry when it uses it. The map is cleared when the
  app quits, so you can't undo a deletion from an earlier session.
- **The LLM API key never leaves main.** `SettingsGetLlmKey` and `SettingsSetLlmKey` return
  only whether a key is saved. The classifier reads the key directly from
  [`../settings`](../settings/llmKey.ts).
- **The assistant keeps one conversation in memory.** It holds the model's messages, with tool
  calls and their results, so a follow-up can refer to earlier posts. A failed or stopped reply
  leaves its message out. Quitting the app forgets the conversation.
- **Deleting a search stops its crawl first.** Both calls run before the crawl's next step, so
  the crawl can't save posts for a search that no longer exists.

## Add a channel

1. Declare the channel and its types in `src/shared/ipc.ts`. Add a request to `InvokeChannel`
   and `InvokeContract`, or add an event to `EventChannel` and `EventContract`.
1. For a request, call `handle()` inside `registerIpcHandlers()`. Check every argument at
   runtime, and keep the handler short: put the work in the module it belongs to, such as
   `../db` or `../crawler`.
1. For an event, call `send(window, EventChannel.YourChannel, payload)` from main.
1. In the renderer, use `window.api.invoke()` for requests or `window.api.on()` for events.

Always refer to a channel through its constant, never by its string. The preload script rejects
channels that aren't declared in the contract.
