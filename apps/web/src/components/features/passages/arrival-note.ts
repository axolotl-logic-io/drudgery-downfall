import { unstable_rethrow } from "next/navigation";

// What to say on the page that a change opens, kept in this page's memory
// until that page opens and says it once. The dialog that sent the change
// closes with the page it is on, so without this nothing would say that the
// change worked.

interface Arrival {
  readonly path: string;
  readonly message: string;
}

let arrival: Arrival | undefined;

// Whether Next handles the error itself, as it does a redirect.
function isHandledByNext(error: unknown): boolean {
  try {
    unstable_rethrow(error);
  } catch {
    return true;
  }
  return false;
}

// Sends a change that opens path once it is saved. A Server Action that
// redirects rejects with an error that Next handles, before the page changes,
// and that is when the message is kept. A redirect somewhere else, such as to
// sign in, drops it.
async function announceOn<Answer>(
  path: string,
  message: string,
  send: () => Promise<Answer>,
): Promise<Answer> {
  try {
    return await send();
  } catch (error) {
    if (isHandledByNext(error)) {
      arrival = { path, message };
    }
    throw error;
  }
}

// The message for the page at this location, a path with its search. A
// message for another page is dropped, so it can't show there later.
function takeArrival(location: string): string | undefined {
  const kept = arrival;
  arrival = undefined;
  if (kept === undefined) {
    return undefined;
  }
  // A location always has a question mark, even with nothing after it.
  const { path, message } = kept;
  return location === path || location === `${path}?` ? message : undefined;
}

export { announceOn, takeArrival };
