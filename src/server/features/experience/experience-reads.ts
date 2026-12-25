import type { FeedbackTotals } from "@/domain/features/experience/feedback-totals.ts";
import type { UserId } from "@/domain/shared/ids.ts";
import { readActivityNow } from "@/server/features/health/health-reads.ts";

async function readFeedbackTotals(user: UserId): Promise<FeedbackTotals> {
  const { feedback } = await readActivityNow(user);
  return feedback;
}

export { readFeedbackTotals };
