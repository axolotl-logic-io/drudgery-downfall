function ifPageShown(act: () => void): void {
  if (!document.hidden) {
    act();
  }
}

/**
 * Acts each time the page is shown again, and on the other events named while
 * it is shown. Returns what stops it.
 */
function whenPageShown(act: () => void, alsoOn: readonly ("focus" | "online")[] = []): () => void {
  const listening = new AbortController();
  const { signal } = listening;
  function actIfShown(): void {
    ifPageShown(act);
  }
  document.addEventListener("visibilitychange", actIfShown, { signal });
  for (const event of alsoOn) {
    globalThis.addEventListener(event, actIfShown, { signal });
  }
  return (): void => {
    listening.abort();
  };
}

export { ifPageShown, whenPageShown };
