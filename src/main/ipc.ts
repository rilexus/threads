import { app, BrowserWindow, ipcMain, type IpcMainInvokeEvent } from 'electron'
import type {
  EventChannel,
  EventChannels,
  InvokeArgs,
  InvokeChannel,
  InvokeResult
} from '../shared/ipc'
import { openThreadsInBrave } from './brave'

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
  payload: EventChannels[C]
): void {
  if (!window.isDestroyed()) window.webContents.send(channel, payload)
}

/** Registers every request handler. Call once, after the app is ready. */
export function registerIpcHandlers(): void {
  handle('app:get-info', () => ({
    name: app.getName(),
    version: app.getVersion(),
    platform: process.platform
  }))

  handle('window:set-title', (event, title) => {
    // Values from the renderer are untrusted, so check them at runtime.
    if (typeof title !== 'string') throw new TypeError('Title must be a string')
    BrowserWindow.fromWebContents(event.sender)?.setTitle(title)
  })

  handle('browser:open-threads', () => openThreadsInBrave())
}
