// The site sends this list, and the CLI checks it.
import { z } from "zod";

const SENT_FEEDBACK = z.object({
  id: z.string(),
  sentAt: z.string(),
  // Empty when nobody was signed in.
  userId: z.string().nullable(),
  isTestAccount: z.boolean(),
  text: z.string(),
});

const FEEDBACK_LIST = z.object({
  // Empty when the list goes back to the first feedback.
  since: z.string().nullable(),
  // The list holds only the latest ones, and this counts them all.
  total: z.number(),
  feedback: SENT_FEEDBACK.array().readonly(),
});

type SentFeedback = Readonly<z.infer<typeof SENT_FEEDBACK>>;
type FeedbackList = Readonly<z.infer<typeof FEEDBACK_LIST>>;

export type { FeedbackList, SentFeedback };
export { FEEDBACK_LIST };
