/**
 * The IPC contract between the main and renderer processes.
 *
 * To add a channel, declare it here, add it to the matching channel list, and
 * then handle it in `src/main/ipc.ts` (requests) or send it from main (events).
 * TypeScript checks both sides against these declarations.
 */

export interface AppInfo {
  name: string
  version: string
  platform: NodeJS.Platform
}

/** Requests the renderer sends to main. Each one resolves with `result`. */
export interface InvokeChannels {
  'app:get-info': { args: []; result: AppInfo }
  'window:set-title': { args: [title: string]; result: void }
  'browser:open-threads': { args: []; result: void }
}

/** Events main pushes to the renderer, keyed by channel, with their payload. */
export interface EventChannels {
  'window:focus-changed': { focused: boolean }
}

export type InvokeChannel = keyof InvokeChannels
export type EventChannel = keyof EventChannels

export type InvokeArgs<C extends InvokeChannel> = InvokeChannels[C]['args']
export type InvokeResult<C extends InvokeChannel> = InvokeChannels[C]['result']

// The preload script checks channels against these lists at runtime, so the
// renderer can't reach channels outside the contract.
export const invokeChannels = [
  'app:get-info',
  'window:set-title',
  'browser:open-threads'
] as const satisfies readonly InvokeChannel[]
export const eventChannels = ['window:focus-changed'] as const satisfies readonly EventChannel[]
