import { useMemo, useSyncExternalStore } from "react";
import type { BrowserPreferences } from "@/client/shared/browser-preferences.ts";

function useBrowserPreference<Value>(
  preference: BrowserPreferences<Value>,
  key: string,
): Value {
  const { subscribe, snapshot, decode } = preference;
  const stored = useSyncExternalStore(
    subscribe,
    () => snapshot(key),
    () => null,
  );
  return useMemo(() => decode(stored), [decode, stored]);
}

export { useBrowserPreference };
