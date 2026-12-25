// Checks that a Server Action or page called Next's `redirect()`. It works by
// throwing an error Next recognizes, so the check passes only if the action
// rejects with that error. This is the one module that knows how Next marks
// it.

import { getURLFromRedirectError } from "next/dist/client/components/redirect.js";
import { isRedirectError } from "next/dist/client/components/redirect-error.js";

// How an action ended: it resolved, or it threw error.
type Outcome =
  { readonly threw: false } | { readonly threw: true; readonly error: unknown };

// Runs action, sync or async, to its outcome.
async function outcomeOf(action: () => unknown): Promise<Outcome> {
  try {
    await action();
  } catch (error) {
    return { threw: true, error };
  }
  return { threw: false };
}

// Passes only if action redirects to the path and optional query fields.
async function expectRedirect(
  action: () => unknown,
  path: string,
  query?: Record<string, string>,
): Promise<void> {
  let destination = path;
  if (query !== undefined) {
    destination = `${path}?${new URLSearchParams(query).toString()}`;
  }
  const outcome = await outcomeOf(action);
  if (!outcome.threw) {
    throw new Error(
      `Expected a redirect to ${destination}, but the action resolved`,
    );
  }
  if (!isRedirectError(outcome.error)) {
    throw new Error(`Expected a redirect to ${destination}`, {
      cause: outcome.error,
    });
  }
  const url = getURLFromRedirectError(outcome.error);
  if (url !== destination) {
    throw new Error(`Expected a redirect to ${destination}, not to ${url}`);
  }
}

export { expectRedirect };
