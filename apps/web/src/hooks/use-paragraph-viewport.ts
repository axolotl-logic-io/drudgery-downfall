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
        const inset = Math.max(
          0,
          globalThis.innerHeight - viewport.height - viewport.offsetTop,
        );
        root.style.setProperty(property, `${inset}px`);
      }
    }
    updateInset();
    viewport.addEventListener("resize", updateInset);
    viewport.addEventListener("scroll", updateInset);
    globalThis.addEventListener("resize", updateInset);
    return (): void => {
      viewport.removeEventListener("resize", updateInset);
      viewport.removeEventListener("scroll", updateInset);
      globalThis.removeEventListener("resize", updateInset);
      root.style.removeProperty(property);
    };
  }, []);
}

export { useParagraphViewport };
