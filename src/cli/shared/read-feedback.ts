import { fieldLines, textBlock } from "@/cli/base/field-text.ts";
import {
  accountText,
  type ReportChoices,
  reportQuery,
} from "@/cli/shared/report-choices.ts";
import { type ReadOptions, readSite } from "@/cli/shared/site-requests.ts";
import {
  FEEDBACK_LIST,
  type FeedbackList,
  type SentFeedback,
} from "@/domain/features/feedback/feedback-list.ts";
import { CLI_FEEDBACK_PATH } from "@/shared/constants/cli.ts";
import {
  EXPORT_USERS_ALL,
  EXPORT_USERS_PARAMETER,
} from "@/shared/constants/export-file.ts";

interface FeedbackChoices extends ReportChoices {
  readonly all: boolean | undefined;
}

function feedbackText(sent: SentFeedback): string {
  return [
    fieldLines([
      ["Sent", sent.sentAt],
      ["Account", accountText(sent)],
    ]),
    textBlock("Feedback", sent.text),
  ].join("\n");
}

async function readFeedback(
  choices: FeedbackChoices,
  options?: ReadOptions,
): Promise<FeedbackList> {
  const query = reportQuery(choices);
  if (choices.all === true) {
    query.set(EXPORT_USERS_PARAMETER, EXPORT_USERS_ALL);
  }
  return await readSite(FEEDBACK_LIST, {
    ...options,
    path: CLI_FEEDBACK_PATH,
    query,
    words: {
      "invalid-options":
        "--since takes a date such as 2026-06-01, or a number of days such as 30d. It can't be in the future.",
    },
  });
}

export type { FeedbackChoices };
export { feedbackText, readFeedback };
