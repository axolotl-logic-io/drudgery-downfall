import { createContext, use, useSyncExternalStore } from "react";

interface ElementStore {
  readonly subscribe: (listener: () => void) => () => void;
  readonly read: () => HTMLElement | null;
  readonly write: (element: HTMLElement | null) => void;
}

interface HeaderPanelElements {
  readonly shell: ElementStore;
  readonly host: ElementStore;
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

function createHeaderPanelElements(): HeaderPanelElements {
  return { shell: createElementStore(), host: createElementStore() };
}

// The elements are in stores so that the context value never changes. When a
// context changes above a page that hasn't hydrated yet, React throws away the
// page's HTML and builds it again in the browser.
const HeaderPanelContext = createContext<HeaderPanelElements | null>(null);
HeaderPanelContext.displayName = "HeaderPanelContext";

function subscribeToNothing(): () => void {
  return (): void => {
    // Nothing to unsubscribe.
  };
}

function readNothing(): null {
  return null;
}

function useHeaderPanelElement(name: keyof HeaderPanelElements): HTMLElement | null {
  const store = use(HeaderPanelContext)?.[name];
  return useSyncExternalStore(
    store?.subscribe ?? subscribeToNothing,
    store?.read ?? readNothing,
    readNothing,
  );
}

export { createHeaderPanelElements, HeaderPanelContext, useHeaderPanelElement };
