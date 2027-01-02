import { createContext, use, useSyncExternalStore } from "react";

interface ElementStore {
  readonly subscribe: (listener: () => void) => () => void;
  readonly read: () => HTMLElement | null;
  readonly write: (element: HTMLElement | null) => void;
}

function createElementStore(): ElementStore {
  const listeners = new Set<() => void>();
  let current: HTMLElement | null = null;
  return {
    subscribe(listener): () => void {
      listeners.add(listener);
      return (): void => {
        listeners.delete(listener);
      };
    },
    read: () => current,
    write(element): void {
      current = element;
      for (const listener of listeners) {
        listener();
      }
    },
  };
}

// The element is in a store so that the context value never changes. When a
// context changes above a page that hasn't hydrated yet, React throws away the
// page's HTML and builds it again in the browser.
const HeaderPanelContext = createContext<ElementStore | null>(null);
HeaderPanelContext.displayName = "HeaderPanelContext";

function subscribeToNothing(): () => void {
  return (): void => {
    // Nothing to unsubscribe.
  };
}

function readNothing(): null {
  return null;
}

/** The place in the header for the button of a panel that a page brings. */
function useHeaderPanelHost(): HTMLElement | null {
  const store = use(HeaderPanelContext);
  return useSyncExternalStore(
    store?.subscribe ?? subscribeToNothing,
    store?.read ?? readNothing,
    readNothing,
  );
}

export { createElementStore, HeaderPanelContext, useHeaderPanelHost };
