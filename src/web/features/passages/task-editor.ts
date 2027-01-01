import { LABEL_NAME } from "@/domain/features/passages/label.ts";
import { TASK_TEXT } from "@/domain/features/passages/passage.ts";
import type { Task } from "@/domain/features/passages/task.ts";
import type { Translate } from "@/i18n/translate.ts";
import { PASSAGE_WORD_MAX, TASK_LINE_MAX } from "@/shared/constants/passages.ts";
import { hasSameLabel, hasSameText } from "@/web/features/passages/task-text.ts";

type ValidateText = (text: string) => { text: string } | { problem: string };

function validateTaskText(t: Translate, value: string): ReturnType<ValidateText> {
  const text = TASK_TEXT.safeParse(value).data;
  if (text === undefined) {
    return { problem: t("passages.invalidText", { max: TASK_LINE_MAX }) };
  }
  return { text };
}

/** Two items with the same label can't have the same text. `others` are the items to compare. */
function validateNewText(
  t: Translate,
  others: readonly Task[],
  value: string,
  label: string | null = null,
): ReturnType<ValidateText> {
  const checked = validateTaskText(t, value);
  if ("text" in checked) {
    const same = others.find(
      (task) => hasSameLabel(task, label) && hasSameText(task, checked.text),
    );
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

function validateLabel(
  t: Translate,
  value: string,
): { readonly label: string | null } | { readonly problem: string } {
  const { data, error } = LABEL_NAME.safeParse(value.trim() === "" ? null : value);
  if (data === undefined) {
    return {
      problem: t("labels.nameProblem", {
        problem: error?.issues[0]?.message ?? "missing",
        max: PASSAGE_WORD_MAX,
      }),
    };
  }
  return { label: data };
}

export type { ValidateText };
export { validateLabel, validateNewText, validateTaskText };
