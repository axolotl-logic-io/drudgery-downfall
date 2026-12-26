"use client";

import type { ComponentProps, JSX, ReactNode } from "react";
import { FieldHint } from "@/client/base/field-hint.tsx";
import { mergeClasses } from "@/client/base/merge-classes.ts";
import { Stack } from "@/client/base/stack.tsx";
import { useFieldIds } from "@/client/shared/use-field-ids.ts";

function ChoiceInput({
  className = "",
  ...props
}: Omit<ComponentProps<"input">, "type"> & {
  readonly type: "checkbox" | "radio";
}): JSX.Element {
  return (
    <input
      {...props}
      className={mergeClasses(
        "m-0 size-6 shrink-0 cursor-pointer accent-primary disabled:cursor-not-allowed disabled:opacity-50",
        className,
      )}
    />
  );
}

function ChoiceField({
  label,
  hint,
  ...attributes
}: {
  readonly label: ReactNode;
  readonly hint?: string | undefined;
} & Omit<
  ComponentProps<typeof ChoiceInput>,
  "aria-describedby" | "className" | "id"
>): JSX.Element {
  const { hintId, wiring } = useFieldIds({ hint });
  return (
    <Stack gap={1}>
      <label
        className="flex min-h-target cursor-pointer items-center gap-2 has-disabled:cursor-not-allowed"
        htmlFor={wiring.id}
      >
        <ChoiceInput {...attributes} {...wiring} />
        <span className="flex min-w-0 items-center gap-2">{label}</span>
      </label>
      {hint !== undefined && <FieldHint id={hintId}>{hint}</FieldHint>}
    </Stack>
  );
}

export { ChoiceField, ChoiceInput };
