import { AsyncLocalStorage } from 'node:async_hooks'
import { tool, type Tool } from 'ai'
import { z } from 'zod'
import type Page from './page.js'

interface FlowContext {
  /**
   * The chain of flows and steps running in the current async context, such
   * as ["threads_like_post", "open the post"].
   */
  path: string[]
  /** Aborts the outermost flow, and with it every flow and step inside it. */
  signal: AbortSignal | undefined
  /** Receives what flows report while they run, such as posts as they're found. */
  onReport: ((data: unknown) => void) | undefined
}

const context = new AsyncLocalStorage<FlowContext>()

/**
 * An error from inside a flow. The message starts with the chain of flows and
 * steps that led to it, and `cause` holds the original error.
 */
export class FlowError extends Error {
  /** The flows and steps that were running. */
  readonly path: string[]

  constructor(path: string[], cause: unknown) {
    const message = cause instanceof Error ? cause.message : String(cause)
    super(`${path.join(' > ')}: ${message}`, { cause })
    this.name = 'FlowError'
    this.path = path
  }
}

/**
 * Wraps `error` in a `FlowError` for `path`. An error that's already a
 * `FlowError` came from deeper in the chain and carries the longer path, so
 * it passes through unchanged.
 */
function wrap(path: string[], error: unknown): FlowError {
  return error instanceof FlowError ? error : new FlowError(path, error)
}

/**
 * Settles with `promise`, or rejects with the signal's reason as soon as
 * `signal` aborts. The work behind `promise` isn't cancelled, but the caller
 * stops waiting for it.
 */
function abortable<T>(promise: Promise<T>, signal: AbortSignal | undefined): Promise<T> {
  if (!signal) return promise
  if (signal.aborted) return Promise.reject(signal.reason)
  return new Promise<T>((resolve, reject) => {
    const onAbort = () => reject(signal.reason)
    signal.addEventListener('abort', onAbort, { once: true })
    promise.then(resolve, reject).finally(() => signal.removeEventListener('abort', onAbort))
  })
}

/**
 * Prints `path`'s last entry, indented by how deeply it's nested.
 */
function log(path: string[]): void {
  console.log(`${'  '.repeat(path.length - 1)}${path.at(-1)}`)
}

/**
 * Formats a Zod error on one line, such as
 * `query: Too small: expected string to have >=1 characters`.
 */
function describeIssues(error: z.ZodError): string {
  return error.issues
    .map((issue) =>
      issue.path.length ? `${issue.path.map(String).join('.')}: ${issue.message}` : issue.message
    )
    .join('; ')
}

/**
 * Runs `fn` as a named step of the current flow. The step shows up in the log
 * and in the path of any error thrown inside it. Steps can contain other steps
 * and other flows. A step stops waiting when the flow's signal aborts.
 *
 * @param label What the step does, such as "enter the title".
 */
export async function step<T>(label: string, fn: () => Promise<T>): Promise<T> {
  const parent = context.getStore()
  const path = [...(parent?.path ?? []), label]
  const signal = parent?.signal
  return context.run({ path, signal, onReport: parent?.onReport }, async () => {
    log(path)
    try {
      signal?.throwIfAborted()
      return await abortable(fn(), signal)
    } catch (error) {
      throw wrap(path, error)
    }
  })
}

/**
 * Waits for `ms` milliseconds. Inside a flow, it rejects as soon as the
 * flow's signal aborts.
 */
export function sleep(ms: number): Promise<void> {
  const signal = context.getStore()?.signal
  return abortable(new Promise<void>((resolve) => setTimeout(resolve, ms)), signal)
}

/**
 * Passes `data` to the caller's `onReport` while the flow runs, such as posts
 * as they're found, so the caller can show progress before the flow returns.
 * Does nothing when the caller passed no `onReport`.
 */
export function report(data: unknown): void {
  context.getStore()?.onReport?.(data)
}

/** What a flow's `run` function receives besides the page and its input. */
export interface FlowRunContext {
  step: typeof step
  sleep: typeof sleep
  report: typeof report
  /**
   * Aborts when the caller stops the flow. Pass it to work that takes a
   * signal; `step` and `sleep` already watch it.
   */
  signal: AbortSignal | undefined
}

export interface FlowOptions {
  /**
   * Stops the flow. A flow called from inside another flow uses the outer
   * flow's signal unless you pass one.
   */
  signal?: AbortSignal
  /**
   * Receives what the flow and the flows inside it pass to `report()`. A flow
   * called from inside another flow uses the outer flow's unless you pass one.
   */
  onReport?: (data: unknown) => void
}

type ParsedInput<I> = I extends z.ZodType ? z.output<I> : Record<string, never>
type RawInput<I> = I extends z.ZodType ? z.input<I> : Record<string, never>

export interface FlowDefinition<I extends z.ZodType | undefined, O> {
  /**
   * A unique name made of letters, digits, underscores, and hyphens, such as
   * `threads_like_post`. Model providers reject tool names with other
   * characters.
   */
  name: string
  /** What the flow does and which page it can start from. A model reads this when it chooses a flow. */
  description: string
  /** Validates and fills in defaults for the input. */
  input?: I
  /** Validates the result. */
  output?: z.ZodType<O>
  run: (page: Page, input: ParsedInput<I>, context: FlowRunContext) => Promise<O>
}

/** A flow, as `defineFlow` returns it. Call it like any other async function. */
export interface Flow<I extends z.ZodType | undefined = z.ZodType | undefined, O = unknown> {
  (page: Page, input?: RawInput<I>, options?: FlowOptions): Promise<O>
  definition: Omit<FlowDefinition<I, O>, 'run'>
}

/**
 * Defines a reusable sequence of page interactions.
 *
 * @returns An async function that runs the flow. Call it like any other
 *   function, including from inside another flow. It throws a `FlowError` for
 *   invalid input or output, for any error while the flow runs, and when its
 *   signal aborts.
 */
export function defineFlow<I extends z.ZodType | undefined = undefined, O = unknown>(
  definition: FlowDefinition<I, O>
): Flow<I, O> {
  const { name, description, input, output, run } = definition
  if (!/^[a-zA-Z0-9_-]{1,64}$/.test(name)) {
    throw new Error(
      `Invalid flow name "${name}". Use up to 64 letters, digits, underscores, or hyphens.`
    )
  }

  const flow = async (page: Page, rawInput: unknown = {}, options: FlowOptions = {}): Promise<O> => {
    const parent = context.getStore()
    const path = [...(parent?.path ?? []), name]
    const signal = options.signal ?? parent?.signal
    const onReport = options.onReport ?? parent?.onReport

    return context.run({ path, signal, onReport }, async () => {
      log(path)

      const parsedInput = input ? input.safeParse(rawInput) : null
      if (parsedInput && !parsedInput.success) {
        throw new FlowError(path, `Invalid input: ${describeIssues(parsedInput.error)}`)
      }

      let result: O
      try {
        signal?.throwIfAborted()
        const data = (parsedInput ? parsedInput.data : rawInput) as ParsedInput<I>
        result = await abortable(run(page, data, { step, sleep, report, signal }), signal)
      } catch (error) {
        throw wrap(path, error)
      }

      const parsedOutput = output ? output.safeParse(result) : null
      if (parsedOutput && !parsedOutput.success) {
        throw new FlowError(path, `Invalid output: ${describeIssues(parsedOutput.error)}`)
      }
      return parsedOutput ? parsedOutput.data : result
    })
  }

  return Object.assign(flow, { definition: { name, description, input, output } })
}

/**
 * Turns flows into AI SDK tools, for `generateText` or `streamText`. A flow
 * without an `input` schema takes no arguments. When the model's request is
 * aborted, the running flow stops too.
 *
 * @param page The tab the flows run in, or a function that returns it. Pass a
 *   function when the tab can close, so each tool call can get a working one.
 * @param options.onReport Receives what a tool's flow passes to `report()`,
 *   with the ID of the tool call it belongs to.
 */
export function toTools(
  page: Page | (() => Promise<Page>),
  // Flows have different input and output types, so accept any of them.
  flows: Flow<any, any>[],
  options: { onReport?: (toolCallId: string, data: unknown) => void } = {}
): Record<string, Tool> {
  const getPage = typeof page === 'function' ? page : async () => page
  return Object.fromEntries(
    flows.map((flow) => {
      const { name, description, input } = flow.definition
      return [
        name,
        tool({
          description,
          inputSchema: (input ?? z.object({})) as z.ZodType<Record<string, unknown>>,
          execute: async (args, { abortSignal, toolCallId }) =>
            flow(await getPage(), args, {
              signal: abortSignal,
              onReport: options.onReport && ((data) => options.onReport?.(toolCallId, data))
            })
        })
      ]
    })
  )
}
