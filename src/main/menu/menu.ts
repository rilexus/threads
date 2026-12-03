import { app, BrowserWindow, Menu, type MenuItemConstructorOptions } from 'electron'
import { EventChannel } from '../../shared/ipc'
import { send } from '../ipc'
import { t } from '../language'

/** The focused window, or the first one when none has focus. */
function targetWindow(): BrowserWindow | undefined {
  return BrowserWindow.getFocusedWindow() ?? BrowserWindow.getAllWindows()[0]
}

/** Asks the window to show the settings page. */
function openSettings(): void {
  const window = targetWindow()
  if (!window) return
  window.show()
  send(window, EventChannel.MenuOpenSettings, undefined)
}

/** Asks the window to show or hide the sidebar that's showing. */
function toggleSidebar(): void {
  const window = targetWindow()
  if (window) send(window, EventChannel.MenuToggleSidebar, undefined)
}

/**
 * Sets the app's menu bar: the standard menus, with Settings in the app menu
 * on macOS and in the File menu elsewhere, and Toggle Sidebar in the View
 * menu. Call again after the language changes, so the labels follow it.
 */
export function buildAppMenu(): void {
  const isMac = process.platform === 'darwin'
  const settings: MenuItemConstructorOptions = {
    label: t().menu.settings,
    accelerator: 'CmdOrCtrl+,',
    click: openSettings
  }

  // The standard View menu, with a sidebar toggle at the top.
  const view: MenuItemConstructorOptions = {
    label: t().menu.view,
    submenu: [
      {
        label: t().menu.toggleSidebar,
        accelerator: isMac ? 'Ctrl+Cmd+S' : 'Ctrl+Shift+S',
        click: toggleSidebar
      },
      { type: 'separator' },
      { role: 'reload' },
      { role: 'forceReload' },
      { role: 'toggleDevTools' },
      { type: 'separator' },
      { role: 'resetZoom' },
      { role: 'zoomIn' },
      { role: 'zoomOut' },
      { type: 'separator' },
      { role: 'togglefullscreen' }
    ]
  }

  const template: MenuItemConstructorOptions[] =
    isMac
      ? [
          {
            label: app.name,
            submenu: [
              { role: 'about' },
              { type: 'separator' },
              settings,
              { type: 'separator' },
              { role: 'services' },
              { type: 'separator' },
              { role: 'hide' },
              { role: 'hideOthers' },
              { role: 'unhide' },
              { type: 'separator' },
              { role: 'quit' }
            ]
          },
          { role: 'fileMenu' },
          { role: 'editMenu' },
          view,
          { role: 'windowMenu' }
        ]
      : [
          { label: '&File', submenu: [settings, { type: 'separator' }, { role: 'quit' }] },
          { role: 'editMenu' },
          view,
          { role: 'windowMenu' }
        ]

  Menu.setApplicationMenu(Menu.buildFromTemplate(template))
}
