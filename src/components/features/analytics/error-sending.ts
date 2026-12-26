import type {
  SentError,
  SentErrors,
} from "@/components/features/analytics/error-description.ts";
import { ERRORS_PATH } from "@/constants/features/analytics/analytics.ts";
import { MS_PER_MINUTE } from "@/constants/shared/time.ts";
import { systemNowMs } from "@/util/shared/clock.ts";

const ERRORS_PER_PAGE_LOAD = 10;
const REPEAT_WINDOW_MS: number = MS_PER_MINUTE;

// A browser refuses a keepalive request when more than 64 KB of them are on
// their way. This leaves half of that for page views.
const KEEPALIVE_BYTES = 32_000;

function problemKey({ name, message, route, digest }: SentError): string {
  return JSON.stringify([name, message, route, digest]);
}

function createErrorSender(): (error: SentError) => void {
  const lastSent = new Map<string, number>();
  let sent = 0;
  let bytesOnTheirWay = 0;

  function isWithinLimits(error: SentError): boolean {
    const key = problemKey(error);
    const now = systemNowMs();
    const last = lastSent.get(key);
    if (
      sent >= ERRORS_PER_PAGE_LOAD ||
      (last !== undefined && now - last < REPEAT_WINDOW_MS)
    ) {
      return false;
    }
    sent += 1;
    lastSent.set(key, now);
    return true;
  }

  function post(body: Blob): void {
    bytesOnTheirWay += body.size;
    // Reporting a failure to send would start a loop, so the error is lost.
    function settle(): void {
      bytesOnTheirWay -= body.size;
    }
    fetch(ERRORS_PATH, {
      method: "POST",
      body,
      // Lets the request finish after the page closes.
      keepalive: bytesOnTheirWay <= KEEPALIVE_BYTES,
    }).then(settle, settle);
  }

  return (error: SentError): void => {
    if (isWithinLimits(error)) {
      const errors: SentErrors = { errors: [error] };
      post(new Blob([JSON.stringify(errors)], { type: "application/json" }));
    }
  };
}

export { createErrorSender };
