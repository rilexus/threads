import { app, BrowserWindow, ipcMain, type IpcMainInvokeEvent } from 'electron'
import {
  InvokeChannel,
  type EventChannel,
  type EventPayload,
  type InvokeArgs,
  type InvokeResult
} from '../shared/ipc'
import { isSearchFilter } from '../shared/search'
import { openThreadsInChrome, searchThreadsInChrome, stopSearch } from './chrome'

type Handler<C extends InvokeChannel> = (
  event: IpcMainInvokeEvent,
  ...args: InvokeArgs<C>
) => InvokeResult<C> | Promise<InvokeResult<C>>

/** Registers a typed handler for a request channel. */
function handle<C extends InvokeChannel>(channel: C, handler: Handler<C>): void {
  ipcMain.handle(channel, (event, ...args) => handler(event, ...(args as InvokeArgs<C>)))
}

/** Sends a typed event to one window's renderer. */
export function send<C extends EventChannel>(
  window: BrowserWindow,
  channel: C,
  payload: EventPayload<C>
): void {
  if (!window.isDestroyed()) window.webContents.send(channel, payload)
}

/** Registers every request handler. Call once, after the app is ready. */
export function registerIpcHandlers(): void {
  handle(InvokeChannel.AppGetInfo, () => ({
    name: app.getName(),
    version: app.getVersion(),
    platform: process.platform
  }))

  handle(InvokeChannel.WindowSetTitle, (event, title) => {
    // Values from the renderer are untrusted, so check them at runtime.
    if (typeof title !== 'string') throw new TypeError('Title must be a string')
    BrowserWindow.fromWebContents(event.sender)?.setTitle(title)
  })

  handle(InvokeChannel.BrowserOpenThreads, () => openThreadsInChrome())

  handle(InvokeChannel.BrowserSearchThreads, (_event, searchId, query, filter) => {
    if (typeof searchId !== 'string') throw new TypeError('Search ID must be a string')
    if (typeof query !== 'string' || !query.trim()) {
      throw new TypeError('Search query must be a non-empty string')
    }
    if (!isSearchFilter(filter)) throw new TypeError(`Unknown search filter: ${String(filter)}`)
    return searchThreadsInChrome(searchId, query.trim(), filter)
  })

  handle(InvokeChannel.BrowserStopSearch, (_event, searchId) => {
    if (typeof searchId !== 'string') throw new TypeError('Search ID must be a string')
    stopSearch(searchId)
  })
}
