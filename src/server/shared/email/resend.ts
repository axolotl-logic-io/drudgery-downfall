import { z } from "zod";
import { HTTP_STATUS } from "@/constants/shared/http-status.ts";
import {
  EmailError,
  type EmailProblem,
} from "@/server/shared/email/email-failure.ts";
import {
  type EmailMessage,
  emailSender,
} from "@/server/shared/email/email-message.ts";

const RESEND_EMAILS_URL = "https://api.resend.com/emails";
const USER_AGENT = "drudgery-downfall";
const REQUEST_DEADLINE_MS = 10_000;

const SENT = z.object({ id: z.string().min(1) });
const REFUSED = z.object({ name: z.string(), message: z.string() });

const QUOTA_ERRORS: ReadonlySet<string> = new Set([
  "daily_quota_exceeded",
  "monthly_quota_exceeded",
]);
const RETRYABLE_ERRORS: ReadonlySet<string> = new Set([
  "rate_limit_exceeded",
  "application_error",
  "internal_server_error",
  "service_unavailable",
  "concurrent_idempotent_requests",
]);
const CONFIGURATION_ERRORS: ReadonlySet<string> = new Set([
  "missing_api_key",
  "invalid_api_key",
  "restricted_api_key",
  "suspended_api_key",
  "invalid_from_address",
]);

function resendProblem(status: number, name: string): EmailProblem {
  if (QUOTA_ERRORS.has(name)) {
    return "quota";
  }
  if (RETRYABLE_ERRORS.has(name)) {
    return "retryable";
  }
  if (
    CONFIGURATION_ERRORS.has(name) ||
    status === HTTP_STATUS.unauthorized ||
    status === HTTP_STATUS.forbidden
  ) {
    return "configuration";
  }
  if (
    status === HTTP_STATUS.tooManyRequests ||
    status >= HTTP_STATUS.internalServerError
  ) {
    return "retryable";
  }
  return "our-bug";
}

function unreachable(cause: unknown): EmailError {
  return new EmailError("Resend could not be reached", {
    problem: "retryable",
    cause,
  });
}

async function readAnswer(response: Response): Promise<unknown> {
  try {
    return await response.json();
  } catch (error) {
    if (error instanceof SyntaxError) {
      return null;
    }
    throw unreachable(error);
  }
}

async function refusal(
  response: Response,
  message: EmailMessage,
): Promise<EmailError> {
  const body = REFUSED.safeParse(await readAnswer(response));
  const name = body.data?.name ?? "unreadable";
  const said = (body.data?.message ?? "").replaceAll(message.to, "<to>");
  return new EmailError(`Resend answered ${response.status} ${name}: ${said}`, {
    problem: resendProblem(response.status, name),
  });
}

async function sendWithResend(
  message: EmailMessage,
  apiKey: string,
  fetchFn: typeof fetch,
): Promise<void> {
  const from = emailSender(message.senderName);
  let response: Response;
  try {
    response = await fetchFn(RESEND_EMAILS_URL, {
      method: "POST",
      headers: {
        authorization: `Bearer ${apiKey}`,
        "content-type": "application/json",
        "user-agent": USER_AGENT,
        "idempotency-key": message.idempotencyKey,
      },
      body: JSON.stringify({
        from,
        to: [message.to],
        subject: message.subject,
        text: message.text,
        html: message.html,
      }),
      signal: AbortSignal.timeout(REQUEST_DEADLINE_MS),
    });
  } catch (error) {
    throw unreachable(error);
  }
  if (!response.ok) {
    throw await refusal(response, message);
  }
  if (!SENT.safeParse(await readAnswer(response)).success) {
    throw new EmailError(
      `Resend answered ${response.status} without the email's id`,
      { problem: "our-bug" },
    );
  }
}

export { sendWithResend };
