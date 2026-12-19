import { join } from 'node:path'
import { app, BrowserWindow, shell } from 'electron'
import { applySavedAppearance, getBackgroundColor, translucentWindow } from './settings'
import { disconnectChrome } from './crawler'
import { closeDatabase } from './db'
import { EventChannel } from '../shared/ipc'
import { registerIpcHandlers, send } from './ipc'
import { buildAppMenu } from './menu'

// End-to-end tests point the app at a temporary folder, so each test starts
// with an empty database and never touches your own data. Set before anything
// reads `userData`.
if (process.env['THREADS_USER_DATA']) {
  app.setPath('userData', process.env['THREADS_USER_DATA'])
}

function createWindow(): void {
  const window = new BrowserWindow({
    width: 1000,
    height: 700,
    // Fits both side columns and leaves room for the content between them.
    minWidth: 760,
    minHeight: 360,
    show: false,
    backgroundColor: getBackgroundColor(),
    // macOS draws its translucent sidebar material behind the whole window.
    // The renderer paints the center column opaque, so only the side columns
    // show it. It follows Reduce Transparency and the light or dark
    // appearance, and turns flat while the window is inactive.
    ...(translucentWindow && {
      vibrancy: 'sidebar' as const,
      visualEffectState: 'followWindow' as const
    }),
    // On macOS the renderer's app bar takes the title bar's place, with the
    // traffic lights centered in its 48 px height. See AppBar.tsx.
    ...(process.platform === 'darwin' && {
      titleBarStyle: 'hiddenInset' as const,
      trafficLightPosition: { x: 18, y: 18 }
    }),
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      sandbox: true
    }
  })

  // Show the window only after the first paint to avoid a white flash.
  window.once('ready-to-show', () => window.show())

  // Tell the renderer when the window gains or loses focus.
  window.on('focus', () => send(window, EventChannel.WindowFocusChanged, { focused: true }))
  window.on('blur', () => send(window, EventChannel.WindowFocusChanged, { focused: false }))

  // Open external links in the default browser instead of a new Electron
  // window. Only web addresses, because links can come from scraped pages.
  window.webContents.setWindowOpenHandler(({ url }) => {
    if (URL.canParse(url) && ['https:', 'http:'].includes(new URL(url).protocol)) {
      void shell.openExternal(url)
    }
    return { action: 'deny' }
  })

  if (!app.isPackaged && process.env['ELECTRON_RENDERER_URL']) {
    window.loadURL(process.env['ELECTRON_RENDERER_URL'])
  } else {
    window.loadFile(join(__dirname, '../renderer/index.html'))
  }
}

app.whenReady().then(() => {
  registerIpcHandlers()
  // Before the window opens, so it starts with the right background.
  applySavedAppearance()
  buildAppMenu()
  createWindow()

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
})

// On quit, stop crawls, close the CDP connection, and close the database.
// Chrome and the tabs the app opened stay open.
app.on('before-quit', () => {
  void disconnectChrome().finally(closeDatabase)
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})
