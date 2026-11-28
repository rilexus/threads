import { useEffect } from 'react'
import { EventChannel } from '../../../shared/ipc'

/**
 * Shows or hides a sidebar when the person chooses View > Toggle Sidebar.
 * Only the sidebar that's showing should respond, so pass `enabled: false`
 * while another one is on screen.
 */
export function useSidebarMenuToggle(
  collapsed: boolean,
  setCollapsed: (value: boolean) => void,
  enabled = true
): void {
  useEffect(() => {
    if (!enabled) return
    return window.api.on(EventChannel.MenuToggleSidebar, () => setCollapsed(!collapsed))
  }, [collapsed, setCollapsed, enabled])
}
