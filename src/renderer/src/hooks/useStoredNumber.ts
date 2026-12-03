import { useCallback, useState } from "react";

function read(key: string, fallback: number): number {
  try {
    const value = Number(localStorage.getItem(key));
    return localStorage.getItem(key) !== null && Number.isFinite(value) ? value : fallback;
  } catch {
    return fallback;
  }
}

/**
 * A number that survives restarts, for per-device conveniences such as a
 * panel's width. Falls back to `fallback` when storage isn't available.
 */
export function useStoredNumber(
  key: string,
  fallback: number,
): [number, (value: number) => void] {
  const [value, setValue] = useState(() => read(key, fallback));

  const update = useCallback(
    (next: number) => {
      setValue(next);
      try {
        localStorage.setItem(key, String(next));
      } catch {
        // Not saved, but the value still changes for this session.
      }
    },
    [key],
  );

  return [value, update];
}
