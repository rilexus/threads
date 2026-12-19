import { useCallback, useEffect, useState } from "react";
import type { AutoReplySettings } from "../../../shared/agent";
import { InvokeChannel } from "../../../shared/ipc";

/**
 * The auto-reply settings, loaded from main and saved there on every change.
 * Null until they're loaded.
 */
export function useAutoReply(): [AutoReplySettings | null, (settings: AutoReplySettings) => void] {
  const [settings, setSettings] = useState<AutoReplySettings | null>(null);

  // Request: load the saved settings once.
  useEffect(() => {
    window.api
      .invoke(InvokeChannel.SettingsGetAutoReply)
      .then(setSettings)
      .catch((error) => console.error("Loading the auto-reply settings failed:", error));
  }, []);

  const update = useCallback((next: AutoReplySettings) => {
    setSettings(next);
    window.api
      .invoke(InvokeChannel.SettingsSetAutoReply, next)
      .catch((error) => console.error("Saving the auto-reply settings failed:", error));
  }, []);

  return [settings, update];
}
