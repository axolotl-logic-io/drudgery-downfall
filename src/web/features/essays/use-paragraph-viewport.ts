"use client";

import { useLayoutEffect } from "react";

function useParagraphViewport(): void {
  useLayoutEffect((): (() => void) | undefined => {
    const viewport = globalThis.visualViewport;
    if (viewport === null) {
      return undefined;
    }
    const root = document.documentElement;
    const property = "--keyboard-inset";
    function updateInset(): void {
      if (viewport !== null) {
        const inset = Math.max(0, globalThis.innerHeight - viewport.height - viewport.offsetTop);
        root.style.setProperty(property, `${inset}px`);
      }
    }
    updateInset();
    const listening = new AbortController();
    const { signal } = listening;
    viewport.addEventListener("resize", updateInset, { signal });
    viewport.addEventListener("scroll", updateInset, { signal });
    globalThis.addEventListener("resize", updateInset, { signal });
    return (): void => {
      listening.abort();
      root.style.removeProperty(property);
    };
  }, []);
}

export { useParagraphViewport };
