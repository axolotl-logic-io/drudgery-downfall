import { config } from "zod";

// Next runs this file first, so this turns off Zod's generated code, which the
// Content-Security-Policy blocks, before any schema exists.
config({ jitless: true });

const listeners = new Set<() => void>();

function subscribeToPageChanges(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function onRouterTransitionStart(): void {
  for (const listener of listeners) {
    listener();
  }
}

export { onRouterTransitionStart, subscribeToPageChanges };
