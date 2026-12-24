"use client";

import type { ComponentProps, JSX, ReactNode } from "react";
import { FieldHint } from "@/components/base/field-hint.tsx";
import { mergeClasses } from "@/components/base/merge-classes.ts";
import { Stack } from "@/components/base/stack.tsx";
import { useFieldIds } from "@/hooks/shared/use-field-ids.ts";

// A checkbox or radio button that shows, in the theme's colour. It is the
// browser's own control, so its keyboard use and its look in forced colors
// come with it. A <label> around it, at least min-h-target tall, gives it a
// large enough target. A task has its own checkbox (task-check.tsx), and a
// setting that applies at once has a Switch.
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

// A checkbox or radio button with its label beside it, and an optional hint
// under both that describes it. The other attributes go to the control.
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
