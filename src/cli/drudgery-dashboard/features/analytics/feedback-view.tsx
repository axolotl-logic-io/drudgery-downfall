import { useInput } from "ink";
import type { JSX } from "react";
import { feedbackText } from "#src/cli/drudgery/features/feedback/read-feedback.ts";
import { ScrolledText } from "#src/cli/drudgery-dashboard/base/scrolled-text.tsx";
import type { SentFeedback } from "#src/domain/features/feedback/feedback-list.ts";

interface FeedbackViewProps {
  readonly sent: SentFeedback;
  readonly height: number;
  readonly onClose: () => void;
}

/** One person's feedback in full. */
function FeedbackView({
  sent,
  height,
  onClose,
}: FeedbackViewProps): JSX.Element {
  useInput((_input, key) => {
    if (key.escape || key.backspace) {
      onClose();
    }
  });
  return <ScrolledText height={height} text={feedbackText(sent)} />;
}

export { FeedbackView };
