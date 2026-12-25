// Checks that a Server Action or page called Next's `redirect()`. It works by
// throwing an error Next recognizes, so the check passes only if the action
// rejects with that error. This is the one module that knows how Next marks
// it.

import { getURLFromRedirectError } from "next/dist/client/components/redirect.js";
import { isRedirectError } from "next/dist/client/components/redirect-error.js";

// The path and query that action, sync or async, redirects to.
async function redirectOf(action: () => unknown): Promise<string> {
  try {
    await action();
  } catch (error) {
    if (isRedirectError(error)) {
      return getURLFromRedirectError(error);
    }
    throw new Error("Expected a redirect", { cause: error });
  }
  throw new Error("Expected a redirect, but the action resolved");
}

// Passes only if action redirects to the path.
async function expectRedirect(
  action: () => unknown,
  path: string,
): Promise<void> {
  const url = await redirectOf(action);
  if (url !== path) {
    throw new Error(`Expected a redirect to ${path}, not to ${url}`);
  }
}

export { expectRedirect, redirectOf };
