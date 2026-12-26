import type { Instrumentation } from "next";
import { unstable_rethrow } from "next/navigation";
import { USER_ID, type UserId } from "@/domain/shared/ids.ts";
import { auth } from "@/server/features/accounts/better-auth.ts";
import { serverErrorFacts } from "@/server/shared/analytics/error-facts.ts";
import { saveError } from "@/server/shared/analytics/save-error.ts";
import { saveLater } from "@/server/shared/analytics/save-later.ts";
import { markSaved, wasSaved } from "@/server/shared/analytics/saved-errors.ts";
import { systemNow } from "@/shared/clock.ts";
import {
  appErrorCaseOf,
  digestOf,
} from "@/shared/features/analytics/error-digest.ts";
import { routePattern } from "@/shared/features/analytics/route-pattern.ts";
import {
  browserName,
  deviceKind,
} from "@/shared/features/analytics/user-agent.ts";

type RequestError = Parameters<Instrumentation.onRequestError>;

function isNextControlFlow(error: unknown): boolean {
  try {
    unstable_rethrow(error);
    return false;
  } catch {
    return true;
  }
}

// Someone who leaves before the page is ready ends its render this way.
function isAbort(error: unknown): boolean {
  return (
    error instanceof Error &&
    (error.name === "AbortError" || error.name === "ResponseAborted")
  );
}

// withAppErrors saved the cause of every AppError. Its case stays when it leaves
// a cached read, but a mark doesn't.
function isKnown(error: unknown): boolean {
  return (
    wasSaved(error) ||
    appErrorCaseOf(error) !== undefined ||
    isNextControlFlow(error) ||
    isAbort(error)
  );
}

function headerOf(
  headers: RequestError[1]["headers"],
  name: string,
): string | undefined {
  const value = headers[name];
  return typeof value === "string" ? value : value?.join("; ");
}

async function accountOf(
  cookie: string | undefined,
): Promise<UserId | undefined> {
  if (cookie === undefined) {
    return undefined;
  }
  try {
    const session = await auth().api.getSession({
      headers: new Headers({ cookie }),
    });
    return USER_ID.safeParse(session?.user.id).data;
  } catch {
    // The error matters more than whose it was.
    return undefined;
  }
}

function saveRequestError(...[error, request, context]: RequestError): void {
  if (isKnown(error)) {
    return;
  }
  markSaved(error);
  const at = systemNow();
  const userAgent = headerOf(request.headers, "user-agent") ?? "";
  const cookie = headerOf(request.headers, "cookie");
  const route = routePattern(request.path);
  saveLater(async () => {
    await saveError({
      source: "server",
      at,
      operation: context.routeType,
      route,
      digest: digestOf(error),
      browser: browserName(userAgent),
      device: deviceKind(userAgent),
      account: await accountOf(cookie),
      facts: serverErrorFacts(error),
    });
  });
}

export { saveRequestError };
