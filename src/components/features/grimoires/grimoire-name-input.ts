import { GRIMOIRE_NAME_MAX } from "@/constants/features/grimoires/grimoires.ts";
import { GRIMOIRE_NAME } from "@/domain/features/grimoires/grimoire-name.ts";
import type { Translate } from "@/i18n/translate.ts";

function grimoireNameInput(container: HTMLElement): HTMLInputElement | null {
  return container.querySelector<HTMLInputElement>("[name=name]");
}

function refuseGrimoireName(
  t: Translate,
  form: HTMLFormElement,
): string | undefined {
  const input = grimoireNameInput(form);
  const name = GRIMOIRE_NAME.safeParse(input?.value ?? "");
  if (name.success) {
    return undefined;
  }
  input?.focus();
  return t("grimoireName.nameProblem", {
    problem: name.error.issues[0]?.message ?? "missing",
    max: GRIMOIRE_NAME_MAX,
  });
}

export { grimoireNameInput, refuseGrimoireName };
