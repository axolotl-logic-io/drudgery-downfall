"use client";

import { useId } from "react";

interface FieldWords {
  readonly label: string;
  readonly hint?: string | undefined;
  readonly error?: string | undefined;
}

interface ControlWiring {
  readonly id: string;
  "aria-describedby"?: string;
  "aria-invalid"?: true;
}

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
