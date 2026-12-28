import type { CommandAnswer } from "@/cli/drudgery/base/command.ts";
import {
  type FeedbackChoices,
  feedbackText,
  readFeedback,
} from "@/cli/shared/read-feedback.ts";
import { whoCounts } from "@/cli/shared/report-choices.ts";
import type { FeedbackList } from "@/domain/features/feedback/feedback-list.ts";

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

async function printFeedback(typed: FeedbackChoices): Promise<CommandAnswer> {
  const list = await readFeedback(typed);
  return { text: listText(list, typed), data: list };
}

export { printFeedback };
