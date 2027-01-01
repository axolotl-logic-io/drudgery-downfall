import type { RefObject } from "react";

function returnFocus(
  opener: HTMLElement | undefined,
  fallback: RefObject<HTMLElement | null> | undefined,
): void {
  if (opener?.isConnected === true) {
    opener.focus();
  }
  if (opener === undefined || document.activeElement !== opener) {
    fallback?.current?.focus();
  }
}

export { returnFocus };
