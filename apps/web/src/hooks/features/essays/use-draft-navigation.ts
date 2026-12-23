"use client";

import { type RefObject, useEffect } from "react";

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

function useDraftNavigation(
  hasUnsavedChanges: boolean,
  bypassRef: RefObject<boolean>,
  onLeave: (target: LeaveTarget) => void,
): void {
  useEffect((): (() => void) | undefined => {
    if (!hasUnsavedChanges) {
      return undefined;
    }
    const original = globalThis.location.href;
    const originalIndex = historyIndex();
    const originalState: unknown = globalThis.history.state;

    function unload(event: BeforeUnloadEvent): void {
      if (!bypassRef.current) {
        event.preventDefault();
      }
    }

    function follow(event: MouseEvent): void {
      if (
        bypassRef.current ||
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
      onLeave({ kind: "route", href: url.pathname + url.search + url.hash });
    }

    function traverse(event: PopStateEvent): void {
      if (bypassRef.current || globalThis.location.href === original) {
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
        onLeave({ kind: "history", delta });
      } else {
        globalThis.history.pushState(originalState, "", original);
        onLeave({
          kind: "route",
          href: destination.pathname + destination.search + destination.hash,
        });
      }
    }

    globalThis.addEventListener("beforeunload", unload);
    document.addEventListener("click", follow, true);
    globalThis.addEventListener("popstate", traverse, true);
    return (): void => {
      globalThis.removeEventListener("beforeunload", unload);
      document.removeEventListener("click", follow, true);
      globalThis.removeEventListener("popstate", traverse, true);
    };
  }, [onLeave, bypassRef, hasUnsavedChanges]);
}

export type { LeaveTarget };
export { useDraftNavigation };
