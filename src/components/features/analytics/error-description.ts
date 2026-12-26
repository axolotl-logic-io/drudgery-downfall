import { unstable_rethrow } from "next/navigation";
import type { z } from "zod";
import { pageLoadId } from "@/components/features/analytics/page-load.ts";
import { ERROR_NAME_MAX } from "@/constants/features/analytics/analytics.ts";
import type {
  BROWSER_ERRORS,
  Breadcrumb,
} from "@/domain/features/analytics/error-report.ts";
import { cleanStack } from "@/util/features/analytics/clean-stack.ts";
import { cleanText } from "@/util/features/analytics/clean-text.ts";
import { routePattern } from "@/util/features/analytics/route-pattern.ts";

type SentErrors = z.input<typeof BROWSER_ERRORS>;
type SentError = SentErrors["errors"][number];

const DIGEST_FORM = /^[\w-]{1,80}(?:@E\d{1,10})?$/u;
const GRIMOIRE_PAGE =
  /^\/grimoires\/(?<grimoireId>[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12})\/?$/iu;
const FIRST_ADDRESS = /(?<scheme>[a-z][a-z\d+.-]*):\/\//iu;
const EXTENSION_SCHEME = /-extension$|^webkit-masked-url$|^user-?script$/iu;

// Next throws these to redirect or to show a not-found page.
function isNextSignal(thrown: unknown): boolean {
  try {
    unstable_rethrow(thrown);
    return false;
  } catch {
    return true;
  }
}

function isFromExtension({ message, stack = "" }: Error): boolean {
  const places = message === "" ? stack : stack.replaceAll(message, "");
  const { scheme = "" } = FIRST_ADDRESS.exec(places)?.groups ?? {};
  return EXTENSION_SCHEME.test(scheme);
}

function isOurs(thrown: unknown): boolean {
  // The window reports a missing value for another site's script, and for
  // notices such as a resize that took more than one frame.
  if (thrown === undefined || thrown === null || isNextSignal(thrown)) {
    return false;
  }
  return !(thrown instanceof Error && isFromExtension(thrown));
}

function readDigest(error: Error): string | undefined {
  if (!("digest" in error && typeof error.digest === "string")) {
    return undefined;
  }
  // In development, the digest can go on to hold a message.
  const [digest = ""] = error.digest.split("\n", 1);
  return DIGEST_FORM.test(digest) ? digest : undefined;
}

type ErrorText = Pick<SentError, "name" | "message" | "stack" | "digest">;

function describeThrown(thrown: unknown): ErrorText {
  if (!(thrown instanceof Error)) {
    // Its value can hold anything, so only its type is safe to send.
    return { name: "NonError", message: `Thrown ${typeof thrown}` };
  }
  const { name, message, stack } = thrown;
  const digest = readDigest(thrown);
  return {
    name: cleanText(name, ERROR_NAME_MAX),
    message: cleanText(message),
    ...(stack === undefined ? {} : { stack: cleanStack(stack, message) }),
    ...(digest === undefined ? {} : { digest }),
  };
}

function describeError(thrown: unknown, breadcrumbs: Breadcrumb[]): SentError {
  const { pathname } = location;
  const { grimoireId } = GRIMOIRE_PAGE.exec(pathname)?.groups ?? {};
  return {
    ...describeThrown(thrown),
    route: routePattern(pathname),
    pageLoadId: pageLoadId(),
    ...(grimoireId === undefined ? {} : { grimoireId }),
    breadcrumbs,
  };
}

export type { SentError, SentErrors };
export { describeError, isOurs };
