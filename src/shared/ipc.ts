/**
 * The IPC contract between the main and renderer processes.
 *
 * To add a channel, add its name to `InvokeChannel` (requests) or
 * `EventChannel` (events) and declare its types in the matching contract
 * below. Then handle it in `src/main/ipc.ts` or send it from main. Always
 * refer to channels through these constants, never by their string.
 */

import type { SearchFilter, SearchResult } from './search'

/** Requests the renderer sends to main. */
export const InvokeChannel = {
  AppGetInfo: 'app:get-info',
  WindowSetTitle: 'window:set-title',
  BrowserOpenThreads: 'browser:open-threads',
  BrowserSearchThreads: 'browser:search-threads',
  BrowserStopSearch: 'browser:stop-search'
} as const

/** Events main pushes to the renderer. */
export const EventChannel = {
  WindowFocusChanged: 'window:focus-changed'
} as const

export type InvokeChannel = (typeof InvokeChannel)[keyof typeof InvokeChannel]
export type EventChannel = (typeof EventChannel)[keyof typeof EventChannel]

export interface AppInfo {
  name: string
  version: string
  platform: NodeJS.Platform
}

/** Arguments and result of each request. */
export interface InvokeContract {
  [InvokeChannel.AppGetInfo]: { args: []; result: AppInfo }
  [InvokeChannel.WindowSetTitle]: { args: [title: string]; result: void }
  [InvokeChannel.BrowserOpenThreads]: { args: []; result: void }
  [InvokeChannel.BrowserSearchThreads]: {
    args: [searchId: string, query: string, filter: SearchFilter]
    result: SearchResult[]
  }
  [InvokeChannel.BrowserStopSearch]: { args: [searchId: string]; result: void }
}

/** Payload of each event. */
export interface EventContract {
  [EventChannel.WindowFocusChanged]: { focused: boolean }
}

export type InvokeArgs<C extends InvokeChannel> = InvokeContract[C]['args']
export type InvokeResult<C extends InvokeChannel> = InvokeContract[C]['result']
export type EventPayload<C extends EventChannel> = EventContract[C]

// The preload script checks channels against these lists at runtime, so the
// renderer can't reach channels outside the contract.
export const invokeChannels: readonly InvokeChannel[] = Object.values(InvokeChannel)
export const eventChannels: readonly EventChannel[] = Object.values(EventChannel)
