import { GRIMOIRES_COPY } from "@/copy/features/grimoires/grimoires.ts";
import { GRIMOIRE_NAME } from "@/domain/features/grimoires/grimoire-name.ts";

// The input of the GrimoireNameField in this form or dialog.
function grimoireNameInput(container: HTMLElement): HTMLInputElement | null {
  return container.querySelector<HTMLInputElement>("[name=name]");
}

// The problem with the name in this form, if it has one. The input then takes
// focus, for the user to correct the name.
function refuseGrimoireName(form: HTMLFormElement): string | undefined {
  const input = grimoireNameInput(form);
  const name = GRIMOIRE_NAME.safeParse(input?.value ?? "");
  if (name.success) {
    return undefined;
  }
  input?.focus();
  return GRIMOIRES_COPY.nameProblem(name.error.issues[0]?.message);
}

export { grimoireNameInput, refuseGrimoireName };
