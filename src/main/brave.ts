import Browser from './lib/browser.js'

export const THREADS_URL = 'https://www.threads.com'

// One connection to Brave, shared by every request. Brave asks you to approve
// each new connection, so reusing it avoids a prompt on every click.
let browser: Browser | undefined

async function getBrowser(): Promise<Browser> {
  if (browser?.connection) return browser

  const next = new Browser()
  await next.connect()
  // Brave closed or dropped the connection, so connect again next time.
  next.connection?.once('disconnected', () => {
    if (browser === next) browser = undefined
  })
  browser = next
  return next
}

/** Opens Threads in a new tab of the Brave window you have open. */
export async function openThreadsInBrave(): Promise<void> {
  const brave = await getBrowser()
  await brave.goto(THREADS_URL)
}

/** Disconnects from Brave. Brave and its tabs stay open. */
export async function disconnectBrave(): Promise<void> {
  await browser?.close()
  browser = undefined
}
