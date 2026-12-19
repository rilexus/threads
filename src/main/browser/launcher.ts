import { spawn } from 'node:child_process'
import { access, rm } from 'node:fs/promises'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { app } from 'electron'
import { t } from '../settings'

const CHROME_BINARY = 'Google Chrome.app/Contents/MacOS/Google Chrome'
// How long Chrome gets to start and report its DevTools address.
const LAUNCH_TIMEOUT = 20_000
const LAUNCH_POLL_INTERVAL = 100

/**
 * The app's own Chrome profile. Chrome allows remote debugging only for a
 * profile other than your default one, so the app keeps its own, with its own
 * sign-ins.
 */
export function chromeProfileDir(): string {
  return join(app.getPath('userData'), 'chrome-profile')
}

async function exists(path: string): Promise<boolean> {
  try {
    await access(path)
    return true
  } catch {
    return false
  }
}

/** The places Chrome installs to on this platform. */
function chromeCandidates(): (string | undefined)[] {
  if (process.platform === 'win32') {
    const windowsBinary = join('Google', 'Chrome', 'Application', 'chrome.exe')
    return [
      process.env['PROGRAMFILES'],
      process.env['PROGRAMFILES(X86)'],
      process.env['LOCALAPPDATA']
    ].map((dir) => dir && join(dir, windowsBinary))
  }
  return [join('/Applications', CHROME_BINARY), join(homedir(), 'Applications', CHROME_BINARY)]
}

/**
 * Finds Chrome where it installs: /Applications or ~/Applications on macOS,
 * Program Files or the user's local app data on Windows. CHROME_PATH
 * overrides them.
 */
async function findChrome(): Promise<string> {
  const candidates = [process.env['CHROME_PATH'], ...chromeCandidates()].filter(
    (path): path is string => Boolean(path)
  )

  for (const path of candidates) {
    if (await exists(path)) return path
  }
  throw new Error(t().errors.chromeNotFound)
}

/**
 * Starts Chrome with the app's profile and remote debugging on, and waits
 * until it writes its DevTools address to `DevToolsActivePort` in the
 * profile. Chrome keeps running after the app quits.
 */
export async function launchChrome(): Promise<void> {
  const chrome = await findChrome()
  const profileDir = chromeProfileDir()
  const activePortFile = join(profileDir, 'DevToolsActivePort')

  // Chrome leaves the file behind when it quits. Remove it so the wait below
  // only ends once this launch writes a new one.
  await rm(activePortFile, { force: true })

  const child = spawn(
    chrome,
    [
      `--user-data-dir=${profileDir}`,
      // 0 lets Chrome pick a free port and write it to DevToolsActivePort.
      '--remote-debugging-port=0',
      '--no-first-run',
      '--no-default-browser-check'
    ],
    { detached: true, stdio: 'ignore' }
  )
  let spawnError: Error | undefined
  child.once('error', (error) => {
    spawnError = error
  })
  child.unref()

  const deadline = Date.now() + LAUNCH_TIMEOUT
  while (Date.now() < deadline) {
    if (spawnError) break
    if (await exists(activePortFile)) return
    await new Promise((resolve) => setTimeout(resolve, LAUNCH_POLL_INTERVAL))
  }
  throw new Error(t().errors.chromeLaunchFailed, { cause: spawnError })
}
