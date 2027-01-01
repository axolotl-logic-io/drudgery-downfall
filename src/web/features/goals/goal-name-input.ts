import { GOAL_NAME } from "@/domain/features/goals/goal-name.ts";
import type { Translate } from "@/i18n/translate.ts";
import { GOAL_NAME_MAX } from "@/shared/constants/goals.ts";

function goalNameInput(container: HTMLElement): HTMLInputElement | null {
  return container.querySelector<HTMLInputElement>("[name=name]");
}

function refuseGoalName(t: Translate, form: HTMLFormElement): string | undefined {
  const input = goalNameInput(form);
  const name = GOAL_NAME.safeParse(input?.value ?? "");
  if (name.success) {
    return undefined;
  }
  input?.focus();
  return t("goalName.nameProblem", {
    problem: name.error.issues[0]?.message ?? "missing",
    max: GOAL_NAME_MAX,
  });
}

export { goalNameInput, refuseGoalName };
