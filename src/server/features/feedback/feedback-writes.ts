import type { UserId } from "@/domain/shared/ids.ts";
import { clientKeyFromHeaders } from "@/server/features/accounts/client-key.ts";
import { countRequest } from "@/server/features/accounts/rate-limits.ts";
import { getDb } from "@/server/shared/db/client.ts";
import { feedback } from "@/server/shared/db/tables/feedback.ts";
import { withAppErrors } from "@/server/shared/errors/to-app-error.ts";
import { FEEDBACK_PER_HOUR } from "@/shared/constants/feedback.ts";

const LIMIT = { requests: FEEDBACK_PER_HOUR, windowMinutes: 60 } as const;

interface SentFeedback {
  readonly text: string;
  /** Empty when nobody is signed in. */
  readonly user: UserId | undefined;
  readonly headers: Headers;
  readonly now: Date;
}

/** Saves the feedback, unless this account or network sent too much. */
async function saveFeedback({
  text,
  user,
  headers,
  now,
}: SentFeedback): Promise<"saved" | "limited"> {
  const sender =
    user === undefined
      ? `client:${clientKeyFromHeaders(headers)}`
      : `account:${user}`;
  return await withAppErrors(
    "saveFeedback",
    async () => {
      const count = await countRequest(`feedback:${sender}`, LIMIT, now);
      if (count === "limited") {
        return "limited";
      }
      await getDb()
        .insert(feedback)
        .values({ text, userId: user, sentAt: now });
      return "saved";
    },
    user,
  );
}

export { saveFeedback };
