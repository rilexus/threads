import { contextBridge, ipcRenderer, type IpcRendererEvent } from 'electron'
import {
  eventChannels,
  invokeChannels,
  type EventChannel,
  type EventChannels,
  type InvokeArgs,
  type InvokeChannel,
  type InvokeResult
} from '../shared/ipc'

const allowedInvoke = new Set<string>(invokeChannels)
const allowedEvents = new Set<string>(eventChannels)

const api = {
  platform: process.platform,
  versions: {
    electron: process.versions.electron,
    chrome: process.versions.chrome,
    node: process.versions.node
  },

  /** Sends a request to main and resolves with its result. */
  invoke<C extends InvokeChannel>(channel: C, ...args: InvokeArgs<C>): Promise<InvokeResult<C>> {
    if (!allowedInvoke.has(channel)) {
      return Promise.reject(new Error(`Unknown IPC channel: ${channel}`))
    }
    return ipcRenderer.invoke(channel, ...args)
  },

  /** Listens for an event from main. Returns a function that stops listening. */
  on<C extends EventChannel>(channel: C, listener: (payload: EventChannels[C]) => void): () => void {
    if (!allowedEvents.has(channel)) throw new Error(`Unknown IPC channel: ${channel}`)
    // Drop the event object so the renderer never gets access to `ipcRenderer`.
    const wrapped = (_event: IpcRendererEvent, payload: EventChannels[C]) => listener(payload)
    ipcRenderer.on(channel, wrapped)
    return () => {
      ipcRenderer.removeListener(channel, wrapped)
    }
  }
}

contextBridge.exposeInMainWorld('api', api)

export type Api = typeof api
