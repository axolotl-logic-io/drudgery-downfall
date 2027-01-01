import type { Translate } from "@/i18n/translate.ts";
import { refuseGoalName } from "@/web/features/goals/goal-name-input.ts";

function refuseWhy(t: Translate, form: HTMLFormElement): string | undefined {
  const input = form.querySelector<HTMLTextAreaElement>("[name=motivation]");
  if (input !== null && input.value.trim() !== "") {
    return undefined;
  }
  input?.focus();
  return t("goalWhy.missing");
}

/** Finds the first field to fix in a goal's form, and moves focus to it. */
function refuseGoalDetails(
  t: Translate,
  form: HTMLFormElement,
): { readonly text: string; readonly field: "name" | "motivation" } | undefined {
  const name = refuseGoalName(t, form);
  if (name !== undefined) {
    return { text: name, field: "name" };
  }
  const why = refuseWhy(t, form);
  return why === undefined ? undefined : { text: why, field: "motivation" };
}

export { refuseGoalDetails };
