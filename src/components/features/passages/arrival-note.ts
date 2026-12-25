import { unstable_rethrow } from "next/navigation";

type Arrival =
  | {
      readonly kind: "message";
      readonly path: string;
      readonly message: string;
    }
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
  arrivalAt: (path: string) => Arrival,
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
  return keepArrival(() => ({ kind: "message", path, message }), send);
}

function focusStarted<Answer>(send: () => Promise<Answer>): Promise<Answer> {
  return keepArrival((path) => ({ kind: "started", path }), send);
}

function takeArrival(location: string): Arrival | undefined {
  const kept = arrival;
  arrival = undefined;
  if (
    kept !== undefined &&
    location !== kept.path &&
    location !== `${kept.path}?`
  ) {
    return undefined;
  }
  return kept;
}

export { announceOn, focusStarted, isHandledByNext, takeArrival };
