import { hasSameText } from "@/components/features/passages/task-text.ts";
import { GRIMOIRE_OVERVIEW_COPY } from "@/copy/features/grimoires/grimoire-overview.ts";
import { PASSAGES_COPY } from "@/copy/features/passages/passages.ts";
import { TASK_TEXT } from "@/domain/features/passages/passage.ts";
import type { Task } from "@/domain/features/passages/task.ts";

type ValidateText = (text: string) => { text: string } | { problem: string };

// Checks a task's text, in every passage kind. The fields have no maxLength:
// it would cut a pasted text short without a word, where this says what the
// limit is.
function validateTaskText(value: string): ReturnType<ValidateText> {
  const text = TASK_TEXT.safeParse(value).data;
  if (text === undefined) {
    return { problem: PASSAGES_COPY.changeProblems["invalid-text"] };
  }
  return { text };
}

// Checks a task's text as validateTaskText does, and refuses one that the
// passage already has, saying why. A task can keep its own text, current.
function validateNewText(
  contents: readonly Task[],
  value: string,
  current = "",
): ReturnType<ValidateText> {
  const checked = validateTaskText(value);
  if ("text" in checked && !hasSameText({ text: current }, checked.text)) {
    const same = contents.find((task) => hasSameText(task, checked.text));
    if (same !== undefined) {
      return {
        problem: GRIMOIRE_OVERVIEW_COPY.adder.already(
          same.text,
          same.checkedOff,
        ),
      };
    }
  }
  return checked;
}

export type { ValidateText };
export { validateNewText, validateTaskText };
