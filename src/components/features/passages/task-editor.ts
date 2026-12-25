import { hasSameText } from "@/components/features/passages/task-text.ts";
import { TASK_LINE_MAX } from "@/constants/features/passages/passages.ts";
import { TASK_TEXT } from "@/domain/features/passages/passage.ts";
import type { Task } from "@/domain/features/passages/task.ts";
import type { Translate } from "@/i18n/translate.ts";

type ValidateText = (text: string) => { text: string } | { problem: string };

function validateTaskText(
  t: Translate,
  value: string,
): ReturnType<ValidateText> {
  const text = TASK_TEXT.safeParse(value).data;
  if (text === undefined) {
    return { problem: t("passages.invalidText", { max: TASK_LINE_MAX }) };
  }
  return { text };
}

function validateNewText(
  t: Translate,
  contents: readonly Task[],
  value: string,
  current = "",
): ReturnType<ValidateText> {
  const checked = validateTaskText(t, value);
  if ("text" in checked && !hasSameText({ text: current }, checked.text)) {
    const same = contents.find((task) => hasSameText(task, checked.text));
    if (same !== undefined) {
      return {
        problem: t("grimoireOverview.adder.already", {
          text: same.text,
          checkedOff: String(same.checkedOff),
        }),
      };
    }
  }
  return checked;
}

export type { ValidateText };
export { validateNewText, validateTaskText };
