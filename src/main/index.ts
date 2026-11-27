import { join } from 'node:path'
import { app, BrowserWindow, nativeTheme, shell } from 'electron'
import { disconnectBrave } from './brave'
import { registerIpcHandlers, send } from './ipc'

function createWindow(): void {
  const window = new BrowserWindow({
    width: 1000,
    height: 700,
    minWidth: 480,
    minHeight: 360,
    show: false,
    backgroundColor: nativeTheme.shouldUseDarkColors ? '#1c1c1e' : '#ffffff',
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      sandbox: true
    }
  })

  // Show the window only after the first paint to avoid a white flash.
  window.once('ready-to-show', () => window.show())

  // Tell the renderer when the window gains or loses focus.
  window.on('focus', () => send(window, 'window:focus-changed', { focused: true }))
  window.on('blur', () => send(window, 'window:focus-changed', { focused: false }))

  // Open external links in the default browser instead of a new Electron window.
  window.webContents.setWindowOpenHandler(({ url }) => {
    shell.openExternal(url)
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
  createWindow()

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
})

// Close the CDP connection on quit. Brave and the tabs it opened stay open.
app.on('before-quit', () => {
  void disconnectBrave()
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})
