import type { RefObject } from "react";

// Focuses the control that opened a task's dialog, or the control that adds a
// task if that one left the page or can't take focus.
function returnFocus(
  opener: HTMLElement | undefined,
  fallback: RefObject<HTMLElement | null>,
): void {
  if (opener?.isConnected === true) {
    opener.focus();
  }
  if (opener === undefined || document.activeElement !== opener) {
    fallback.current?.focus();
  }
}

export { returnFocus };
