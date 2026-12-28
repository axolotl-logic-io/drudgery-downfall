import { and, desc, eq, gte, isNull, or, type SQL, sql } from "drizzle-orm";
import type { FeedbackList } from "@/domain/features/feedback/feedback-list.ts";
import type { UserId } from "@/domain/shared/ids.ts";
import { utcDate } from "@/server/features/analytics/report-window.ts";
import { getDb } from "@/server/shared/db/client.ts";
import { feedback } from "@/server/shared/db/tables/feedback.ts";
import { users } from "@/server/shared/db/tables/users.ts";
import { withAppErrors } from "@/server/shared/errors/to-app-error.ts";

const FEEDBACK_SHOWN = 100;

interface EveryoneChoices {
  readonly shouldIncludeTests: boolean;
  readonly shouldIncludeAdmins: boolean;
}

interface FeedbackChoices {
  /** The start of a UTC day. Without it, the list goes back to the first one. */
  readonly from: Date | undefined;
  /** One account, or everyone that these choices let in. */
  readonly whose: UserId | EveryoneChoices;
}

// Feedback from signed-out visitors has no account, so it stays in.
function isFrom(whose: UserId | EveryoneChoices): SQL | undefined {
  if (typeof whose === "string") {
    return eq(feedback.userId, whose);
  }
  return and(
    whose.shouldIncludeTests
      ? undefined
      : or(isNull(users.id), eq(users.isTestAccount, false)),
    whose.shouldIncludeAdmins
      ? undefined
      : or(isNull(users.id), eq(users.isAdmin, false)),
  );
}

/** Reads the latest feedback, newest first. */
async function readFeedback({
  from,
  whose,
}: FeedbackChoices): Promise<FeedbackList> {
  const rows = await withAppErrors("readFeedback", () =>
    getDb()
      .select({
        id: feedback.id,
        sentAt: feedback.sentAt,
        userId: feedback.userId,
        isTestAccount: users.isTestAccount,
        text: feedback.text,
        total: sql<number>`(count(*) over ())::integer`,
      })
      .from(feedback)
      .leftJoin(users, eq(users.id, feedback.userId))
      .where(
        and(
          isFrom(whose),
          from === undefined ? undefined : gte(feedback.sentAt, from),
        ),
      )
      .orderBy(desc(feedback.sentAt), desc(feedback.id))
      .limit(FEEDBACK_SHOWN),
  );
  return {
    since: from === undefined ? null : utcDate(from),
    total: rows[0]?.total ?? 0,
    feedback: rows.map(({ id, sentAt, userId, isTestAccount, text }) => ({
      id,
      sentAt: sentAt.toISOString(),
      userId,
      isTestAccount: isTestAccount === true,
      text,
    })),
  };
}

export { readFeedback };
