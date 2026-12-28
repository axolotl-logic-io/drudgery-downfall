import type { CommandAnswer } from "#src/cli/drudgery/base/command.ts";
import { fieldLines, textBlock } from "#src/cli/drudgery/base/field-text.ts";
import {
  accountText,
  type ReportChoices,
  reportQuery,
  whoCounts,
} from "#src/cli/drudgery/features/analytics/report-options.ts";
import {
  type ReadOptions,
  readSite,
} from "#src/cli/drudgery/shared/site-requests.ts";
import {
  FEEDBACK_LIST,
  type FeedbackList,
  type SentFeedback,
} from "#src/domain/features/feedback/feedback-list.ts";
import { CLI_FEEDBACK_PATH } from "#src/shared/constants/cli.ts";
import {
  EXPORT_USERS_ALL,
  EXPORT_USERS_PARAMETER,
} from "#src/shared/constants/export-file.ts";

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

function heading({ since }: FeedbackList, choices: FeedbackChoices): string {
  const time = since === null ? "From any time" : `Since ${since} (UTC)`;
  return choices.all === true ? `${time}, ${whoCounts(choices)}` : time;
}

function listText(list: FeedbackList, choices: FeedbackChoices): string {
  const { feedback, total } = list;
  const everyone = choices.all === true ? " --all" : "";
  return [
    heading(list, choices),
    ...(feedback.length === 0 ? ["None."] : feedback.map(feedbackText)),
    ...(total > feedback.length
      ? [
          `These are the latest ${feedback.length} of ${total}. To save every one, run: drudgery feedback export${everyone}`,
        ]
      : []),
  ].join("\n\n");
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

async function printFeedback(typed: FeedbackChoices): Promise<CommandAnswer> {
  const list = await readFeedback(typed);
  return { text: listText(list, typed), data: list };
}

export type { FeedbackChoices };
export { feedbackText, printFeedback, readFeedback };
