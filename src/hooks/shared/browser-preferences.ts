type StorageScope = "localStorage" | "sessionStorage";

// A value that storage refused, and the stored value it stands in for.
interface RefusedWrite {
  readonly value: string;
  readonly replaces: string | null;
}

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
  scope: StorageScope = "localStorage",
): BrowserPreferences<Value> {
  const listeners = new Set<() => void>();
  const refused = new Map<string, RefusedWrite>();

  function subscribe(listener: () => void): () => void {
    listeners.add(listener);
    globalThis.addEventListener("storage", listener);
    return (): void => {
      listeners.delete(listener);
      globalThis.removeEventListener("storage", listener);
    };
  }

  function readStored(key: string): string | null {
    try {
      return globalThis[scope].getItem(key);
    } catch {
      return null;
    }
  }

  // A refused value lasts until the page reloads, or until another tab
  // changes the stored one.
  function snapshot(key: string): string | null {
    const stored = readStored(key);
    const kept = refused.get(key);
    if (kept?.replaces === stored) {
      return kept.value;
    }
    refused.delete(key);
    return stored;
  }

  function write(key: string, value: string): void {
    refused.delete(key);
    try {
      globalThis[scope].setItem(key, value);
    } catch {
      refused.set(key, { value, replaces: readStored(key) });
    }
    for (const listener of listeners) {
      listener();
    }
  }

  return { subscribe, snapshot, decode, write };
}

export type { BrowserPreferences };
export { createBrowserPreferences, parsePreferenceJson };
