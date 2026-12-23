// The running totals a feedback notice compares before and after an action.
// The events that give and take them are in
// src/server/db/features/experience/check-off-parts.ts.

import type { FeedbackTotals } from "@/domain/features/experience/feedback-totals.ts";
import type { UserId } from "@/domain/shared/ids.ts";
import { readActivityNow } from "@/server/db/features/health/health-reads.ts";

// Use the same replay as Home.
async function readFeedbackTotals(user: UserId): Promise<FeedbackTotals> {
  const { feedback } = await readActivityNow(user);
  return feedback;
}

export { readFeedbackTotals };
