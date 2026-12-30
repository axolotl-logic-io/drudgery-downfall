/**
 * Passes a request to a Server Action as a browser could send it. An action's
 * type says what the site sends, but anyone can send it something else.
 */
function sentRequest(request: unknown): never {
  // biome-ignore lint/nursery/noUnsafeTypeAssertion: the action has to check the request itself
  return request as never;
}

export { sentRequest };
