import { useMemo, useSyncExternalStore } from "react";
import type {
  BrowserPreferences,
  StorageScope,
} from "@/shared/browser/browser-preferences.ts";

function useBrowserPreference<Value>(
  preference: BrowserPreferences<Value>,
  key: string,
  area?: StorageScope,
): Value {
  const { subscribe, snapshot, missing, decode } = preference;
  const stored = useSyncExternalStore(
    subscribe,
    () => snapshot(key, area),
    () => missing,
  );
  return useMemo(() => decode(stored), [decode, stored]);
}

export { useBrowserPreference };
