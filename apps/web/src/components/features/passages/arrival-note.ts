import { unstable_rethrow } from "next/navigation";

// What to do on the page that a change opens, kept in this page's memory
// until that page opens and does it once. The dialog that sent the change
// closes with the page it is on, so without this nothing would say that the
// change worked, and focus would be lost.

type Arrival =
  | {
      readonly kind: "message";
      readonly path: string;
      readonly message: string;
    }
  // A grimoire was started. Only the server knows its address beforehand.
  | { readonly kind: "started" };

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

// Sends a change that opens another page once it is saved. A Server Action
// that redirects rejects with an error that Next handles, before the page
// changes, and that is when the arrival is kept.
async function keepArrival<Answer>(
  kept: Arrival,
  send: () => Promise<Answer>,
): Promise<Answer> {
  try {
    return await send();
  } catch (error) {
    if (isHandledByNext(error)) {
      arrival = kept;
    }
    throw error;
  }
}

// Sends a change that opens path, which then says message. A redirect
// somewhere else, such as to sign in, drops it.
function announceOn<Answer>(
  path: string,
  message: string,
  send: () => Promise<Answer>,
): Promise<Answer> {
  return keepArrival({ kind: "message", path, message }, send);
}

// Sends a new grimoire, whose page then takes focus.
function focusStarted<Answer>(send: () => Promise<Answer>): Promise<Answer> {
  return keepArrival({ kind: "started" }, send);
}

// The arrival for the page at this location, a path with its search. One for
// another page is dropped, so it can't show there later.
function takeArrival(location: string): Arrival | undefined {
  const kept = arrival;
  arrival = undefined;
  // A location always has a question mark, even with nothing after it.
  if (
    kept?.kind === "message" &&
    location !== kept.path &&
    location !== `${kept.path}?`
  ) {
    return undefined;
  }
  return kept;
}

export { announceOn, focusStarted, isHandledByNext, takeArrival };
