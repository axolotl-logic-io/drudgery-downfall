import { unstable_rethrow } from "next/navigation";
import type { SavedPassageChange } from "@/domain/features/passages/task.ts";

type Arrival =
  | ({
      readonly kind: "message";
      readonly path: string;
      readonly message: string;
    } & Pick<SavedPassageChange, "historyRequest">)
  | { readonly kind: "started"; readonly path: string };

let arrival: Arrival | undefined;

function isHandledByNext(error: unknown): boolean {
  try {
    unstable_rethrow(error);
  } catch {
    return true;
  }
  return false;
}

// Next keeps it in the error's digest: NEXT_REDIRECT;push;/path;303;
function redirectPath(error: unknown): string {
  if (!(error instanceof Error && "digest" in error)) {
    return "";
  }
  return String(error.digest).split(";").slice(2, -2).join(";");
}

async function keepArrival<Answer>(
  arrivalAt: (path: string) => Arrival | undefined,
  send: () => Promise<Answer>,
): Promise<Answer> {
  try {
    return await send();
  } catch (error) {
    if (isHandledByNext(error)) {
      arrival = arrivalAt(redirectPath(error));
    }
    throw error;
  }
}

function announceOn<Answer>(
  path: string,
  message: string,
  send: () => Promise<Answer>,
): Promise<Answer> {
  return keepArrival(
    (redirected) => (redirected === path ? { kind: "message", path, message } : undefined),
    send,
  );
}

/** Says that a change was saved, on the page that opens after it. */
function announceSaved(
  path: string,
  message: string,
  { historyRequest }: Pick<SavedPassageChange, "historyRequest"> = {},
): void {
  arrival = { kind: "message", path, message, ...(historyRequest && { historyRequest }) };
}

function focusStarted<Answer>(send: () => Promise<Answer>): Promise<Answer> {
  return keepArrival((path) => ({ kind: "started", path }), send);
}

function takeArrival(location: string): Arrival | undefined {
  const kept = arrival;
  // The page being left can run its effects again before the next page opens.
  if (kept === undefined || (location !== kept.path && location !== `${kept.path}?`)) {
    return undefined;
  }
  arrival = undefined;
  return kept;
}

export { announceOn, announceSaved, focusStarted, takeArrival };
