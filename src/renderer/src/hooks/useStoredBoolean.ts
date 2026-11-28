import { useCallback, useState } from "react";

function read(key: string, fallback: boolean): boolean {
  try {
    const value = localStorage.getItem(key);
    return value === null ? fallback : value === "true";
  } catch {
    return fallback;
  }
}

/**
 * A boolean that survives restarts, for per-device conveniences such as a
 * collapsed panel. Falls back to `fallback` when storage isn't available.
 */
export function useStoredBoolean(
  key: string,
  fallback: boolean,
): [boolean, (value: boolean) => void] {
  const [value, setValue] = useState(() => read(key, fallback));

  const update = useCallback(
    (next: boolean) => {
      setValue(next);
      try {
        localStorage.setItem(key, String(next));
      } catch {
        // Not saved, but the panel still changes for this session.
      }
    },
    [key],
  );

  return [value, update];
}
