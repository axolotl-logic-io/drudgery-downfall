type StorageScope = "localStorage" | "sessionStorage";
type ChangePolicy = "silent" | "stored" | "failed-write" | "latest";

interface BrowserPreferences<Value> {
  readonly subscribe: (listener: () => void) => () => void;
  readonly snapshot: (key: string) => string | null;
  readonly decode: (stored: string | null) => Value;
  readonly write: (key: string, value: string) => void;
}

function parsePreferenceJson(stored: string | null): unknown {
  try {
    return JSON.parse(stored ?? "null");
  } catch {
    return undefined;
  }
}

// Owns the string snapshot and storage failures. Callers decode their own
// values, and can share one subscription across a family of keys.
function createBrowserPreferences<Value>(
  decode: (stored: string | null) => Value,
  changes: ChangePolicy,
  scope: StorageScope = "localStorage",
): BrowserPreferences<Value> {
  const listeners = new Set<() => void>();
  const fallback = new Map<string, string>();

  function subscribe(listener: () => void): () => void {
    if (changes === "silent") {
      return (): void => undefined;
    }
    listeners.add(listener);
    globalThis.addEventListener("storage", listener);
    return (): void => {
      listeners.delete(listener);
      globalThis.removeEventListener("storage", listener);
    };
  }

  function snapshot(key: string): string | null {
    try {
      return globalThis[scope].getItem(key);
    } catch {
      return fallback.get(key) ?? null;
    }
  }

  function write(key: string, value: string): void {
    if (changes === "latest") {
      fallback.set(key, value);
    }
    let storage: Storage | undefined;
    try {
      storage = globalThis[scope];
      storage.setItem(key, value);
    } catch {
      if (changes === "failed-write") {
        fallback.set(key, value);
      }
      // Sound choices notify if storage is inaccessible, but a rejected
      // setItem leaves their subscribers alone.
      if (changes === "stored" && storage !== undefined) {
        return;
      }
    }
    for (const listener of listeners) {
      listener();
    }
  }

  return { subscribe, snapshot, decode, write };
}

export type { BrowserPreferences };
export { createBrowserPreferences, parsePreferenceJson };
