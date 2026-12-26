"use client";

import { useSyncExternalStore } from "react";

const WIDE_SCREEN = "(min-width: 64rem)";

function subscribeWidth(notify: () => void): () => void {
  const media = globalThis.matchMedia(WIDE_SCREEN);
  media.addEventListener("change", notify);
  return (): void => {
    media.removeEventListener("change", notify);
  };
}

function isWide(): boolean {
  return globalThis.matchMedia(WIDE_SCREEN).matches;
}

function isWideOnServer(): boolean {
  return false;
}

function useIsWideScreen(): boolean {
  return useSyncExternalStore(subscribeWidth, isWide, isWideOnServer);
}

export { useIsWideScreen };
