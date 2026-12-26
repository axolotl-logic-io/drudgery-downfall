import type { UserId } from "@/domain/shared/ids.ts";
import { clientKeyFromHeaders } from "@/server/features/accounts/client-key.ts";
import {
  countRequest,
  type LimitAnswer,
  type RateLimit,
} from "@/server/features/accounts/rate-limits.ts";

type TrackingRequest = "usage" | "errors" | "export";

const LIMITS: Readonly<Record<TrackingRequest, RateLimit>> = {
  usage: { requests: 600, windowMinutes: 15 },
  errors: { requests: 60, windowMinutes: 15 },
  export: { requests: 5, windowMinutes: 60 },
};

function countTrackingRequest(
  kind: TrackingRequest,
  user: UserId | undefined,
  headers: Headers,
  now: Date,
): Promise<LimitAnswer> {
  const sender =
    user === undefined
      ? `client:${clientKeyFromHeaders(headers)}`
      : `account:${user}`;
  return countRequest(`tracking-${kind}:${sender}`, LIMITS[kind], now);
}

export { countTrackingRequest };
