import { TASK_TEXT } from "@/domain/features/passages/passage.ts";
import type { Task } from "@/domain/features/passages/task.ts";
import type { Translate } from "@/i18n/translate.ts";
import { TASK_LINE_MAX } from "@/shared/constants/passages.ts";
import { hasSameText } from "@/web/features/passages/task-text.ts";

type ValidateText = (text: string) => { text: string } | { problem: string };

function validateTaskText(t: Translate, value: string): ReturnType<ValidateText> {
  const text = TASK_TEXT.safeParse(value).data;
  if (text === undefined) {
    return { problem: t("passages.invalidText", { max: TASK_LINE_MAX }) };
  }
  return { text };
}

/** Two items in a collection can't have the same text. `others` are the items to compare. */
function validateNewText(
  t: Translate,
  others: readonly Task[],
  value: string,
): ReturnType<ValidateText> {
  const checked = validateTaskText(t, value);
  if ("text" in checked) {
    const same = others.find((task) => hasSameText(task, checked.text));
    if (same !== undefined) {
      return {
        problem: t("goalOverview.adder.already", {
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
