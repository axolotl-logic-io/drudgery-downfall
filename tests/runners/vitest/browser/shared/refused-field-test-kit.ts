import type { Locator } from "vitest/browser";

interface FieldState {
  readonly description: string;
  readonly hasFocus: boolean;
  readonly isInvalid: boolean;
  readonly value: string;
}

function fieldState(field: Locator): FieldState {
  const input = field.element();
  if (!(input instanceof HTMLInputElement)) {
    throw new Error("The field isn't a text input");
  }
  return {
    description: (input.ariaDescribedByElements ?? [])
      .map((element) => element.textContent)
      .join(" "),
    hasFocus: input === document.activeElement,
    isInvalid: input.getAttribute("aria-invalid") === "true",
    value: input.value,
  };
}

function refusedField(value: string, description: string): FieldState {
  return { description, hasFocus: true, isInvalid: true, value };
}

export { fieldState, refusedField };
