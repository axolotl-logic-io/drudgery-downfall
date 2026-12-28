import { Text, useInput } from "ink";
import type { JSX } from "react";
import {
  errorText,
  readError,
} from "#src/cli/drudgery/features/analytics/error-details.ts";
import { ScrolledText } from "#src/cli/drudgery-dashboard/base/scrolled-text.tsx";
import { useAnswer } from "#src/cli/drudgery-dashboard/base/use-answer.ts";

interface ErrorViewProps {
  readonly errorId: string;
  readonly height: number;
  readonly onClose: () => void;
}

/** One error, with the last times that it happened. */
function ErrorView({ errorId, height, onClose }: ErrorViewProps): JSX.Element {
  const { value, problem, refresh } = useAnswer(readError, errorId);
  useInput((input, key) => {
    if (key.escape || key.backspace) {
      onClose();
    } else if (input === "r") {
      refresh();
    }
  });
  if (value === undefined) {
    return <Text>{problem ?? "Loading…"}</Text>;
  }
  return <ScrolledText height={height} text={errorText(value)} />;
}

export { ErrorView };
