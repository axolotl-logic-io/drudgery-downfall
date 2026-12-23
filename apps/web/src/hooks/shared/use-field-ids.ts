"use client";

import { useId } from "react";

// The words around a field's control: its label, an optional hint, and the
// error that the form's last answer found in it, if any.
interface FieldWords {
  readonly label: string;
  readonly hint?: string | undefined;
  readonly error?: string | undefined;
}

// The attributes a field gives its control, so the control is named by the
// label, described by the hint and the error, and marked invalid while the
// error shows.
interface ControlWiring {
  readonly id: string;
  "aria-describedby"?: string;
  "aria-invalid"?: true;
}

// The ids of the field's parts, and the wiring for its control.
function useFieldIds({ hint, error }: Pick<FieldWords, "hint" | "error">): {
  hintId: string;
  errorId: string;
  wiring: ControlWiring;
} {
  const id = useId();
  const hintId = `${id}-hint`;
  const errorId = `${id}-error`;
  const wiring: ControlWiring = { id };
  const describedBy: string[] = [];
  if (hint !== undefined) {
    describedBy.push(hintId);
  }
  if (error !== undefined) {
    describedBy.push(errorId);
    wiring["aria-invalid"] = true;
  }
  if (describedBy.length > 0) {
    wiring["aria-describedby"] = describedBy.join(" ");
  }
  return { hintId, errorId, wiring };
}

export type { ControlWiring, FieldWords };
export { useFieldIds };
