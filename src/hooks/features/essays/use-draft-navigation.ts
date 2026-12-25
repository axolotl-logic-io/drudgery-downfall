"use client";

import { type RefObject, useEffect, useRef, useState } from "react";

type LeaveTarget =
  | { readonly kind: "route"; readonly href: string }
  | { readonly kind: "history"; readonly delta: number };

function historyIndex(): number | undefined {
  const view = document.defaultView;
  if (view === null || !("navigation" in view)) {
    return undefined;
  }
  const { navigation } = view;
  if (
    typeof navigation === "object" &&
    navigation !== null &&
    "currentEntry" in navigation
  ) {
    const { currentEntry } = navigation;
    if (
      typeof currentEntry === "object" &&
      currentEntry !== null &&
      "index" in currentEntry &&
      typeof currentEntry.index === "number"
    ) {
      return currentEntry.index;
    }
  }
  return undefined;
}

interface DraftNavigation {
  // Where the user asked to go from unsaved changes.
  readonly leaving: LeaveTarget | undefined;
  readonly stay: () => void;
  readonly restoreFocus: () => undefined;
  // Goes through the history without asking.
  readonly traverse: (delta: number) => void;
}

// Asks before the browser leaves unsaved changes. The focus then returns to
// what the user clicked, or to the field.
function useDraftNavigation(
  hasUnsavedChanges: boolean,
  fieldRef: RefObject<HTMLElement | null>,
): DraftNavigation {
  const [leaving, setLeaving] = useState<LeaveTarget | undefined>(undefined);
  const clickedRef = useRef<HTMLElement | null>(null);
  const isTraversingRef = useRef<boolean>(false);
  useEffect((): (() => void) | undefined => {
    isTraversingRef.current = false;
    if (!hasUnsavedChanges) {
      return undefined;
    }
    const original = globalThis.location.href;
    const originalIndex = historyIndex();
    const originalState: unknown = globalThis.history.state;

    function askToLeave(destination: LeaveTarget): void {
      const active = document.activeElement;
      if (active instanceof HTMLElement) {
        clickedRef.current = active;
      }
      setLeaving(destination);
    }

    function unload(event: BeforeUnloadEvent): void {
      if (!isTraversingRef.current) {
        event.preventDefault();
      }
    }

    function follow(event: MouseEvent): void {
      if (
        event.defaultPrevented ||
        event.button !== 0 ||
        event.metaKey ||
        event.ctrlKey ||
        event.shiftKey ||
        event.altKey ||
        !(event.target instanceof Element)
      ) {
        return;
      }
      const link = event.target.closest<HTMLAnchorElement>("a[href]");
      if (
        link === null ||
        (link.target !== "" && link.target !== "_self") ||
        link.hasAttribute("download")
      ) {
        return;
      }
      const url = new URL(link.href);
      if (
        url.origin !== globalThis.location.origin ||
        (url.pathname === globalThis.location.pathname &&
          url.search === globalThis.location.search)
      ) {
        return;
      }
      event.preventDefault();
      askToLeave({ kind: "route", href: url.pathname + url.search + url.hash });
    }

    function interrupt(event: PopStateEvent): void {
      if (isTraversingRef.current || globalThis.location.href === original) {
        return;
      }
      const destination = new URL(globalThis.location.href);
      const currentIndex = historyIndex();
      event.stopImmediatePropagation();
      if (
        currentIndex !== undefined &&
        originalIndex !== undefined &&
        currentIndex !== originalIndex
      ) {
        const delta = currentIndex - originalIndex;
        globalThis.history.go(-delta);
        askToLeave({ kind: "history", delta });
      } else {
        globalThis.history.pushState(originalState, "", original);
        askToLeave({
          kind: "route",
          href: destination.pathname + destination.search + destination.hash,
        });
      }
    }

    globalThis.addEventListener("beforeunload", unload);
    document.addEventListener("click", follow, true);
    globalThis.addEventListener("popstate", interrupt, true);
    return (): void => {
      globalThis.removeEventListener("beforeunload", unload);
      document.removeEventListener("click", follow, true);
      globalThis.removeEventListener("popstate", interrupt, true);
    };
  }, [hasUnsavedChanges]);

  function stay(): void {
    setLeaving(undefined);
  }
  function restoreFocus(): undefined {
    (clickedRef.current ?? fieldRef.current)?.focus();
  }
  function traverse(delta: number): void {
    isTraversingRef.current = true;
    globalThis.history.go(delta);
  }
  return { leaving, stay, restoreFocus, traverse };
}

export type { LeaveTarget };
export { useDraftNavigation };
