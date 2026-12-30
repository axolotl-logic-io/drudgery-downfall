import type { User } from "@/domain/features/accounts/user.ts";
import { currentUser } from "@/server/features/accounts/current-user.ts";
import { systemNow } from "@/shared/clock.ts";
import { NO_STORE } from "@/shared/constants/http-headers.ts";
import { HTTP_STATUS } from "@/shared/constants/http-status.ts";

const REFUSAL_STATUS = {
  busy: HTTP_STATUS.serviceUnavailable,
  invalid: HTTP_STATUS.badRequest,
  limited: HTTP_STATUS.tooManyRequests,
  "not-found": HTTP_STATUS.notFound,
  "other-site": HTTP_STATUS.forbidden,
  "signed-out": HTTP_STATUS.unauthorized,
  "too-large": HTTP_STATUS.contentTooLarge,
} as const;

type BrowserRefusal = keyof typeof REFUSAL_STATUS;
type BrowserAnswer = (user: User, now: Date) => Promise<Response | BrowserRefusal>;

function browserAnswer(value: object): Response {
  return Response.json(value, { headers: NO_STORE });
}

function browserRefusal(refusal: BrowserRefusal): Response {
  return new Response(null, { status: REFUSAL_STATUS[refusal], headers: NO_STORE });
}

// Every current browser sends this header, so another site can't use someone's
// browser to send a request that needs it.
function isFromThisSite(request: Request): boolean {
  return request.headers.get("sec-fetch-site") === "same-origin";
}

/** Answers a request from the browser of someone who is signed in. */
async function answerBrowser(answer: BrowserAnswer): Promise<Response> {
  const user = await currentUser();
  if (user === undefined) {
    return browserRefusal("signed-out");
  }
  const response = await answer(user, systemNow());
  return typeof response === "string" ? browserRefusal(response) : response;
}

/** Does the same, but only for a request that one of this site's pages sent. */
async function answerThisSite(request: Request, answer: BrowserAnswer): Promise<Response> {
  return isFromThisSite(request) ? await answerBrowser(answer) : browserRefusal("other-site");
}

export { answerBrowser, answerThisSite, browserAnswer, isFromThisSite };
