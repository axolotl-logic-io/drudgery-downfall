import { getURLFromRedirectError } from "next/dist/client/components/redirect.js";
import { isRedirectError } from "next/dist/client/components/redirect-error.js";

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
