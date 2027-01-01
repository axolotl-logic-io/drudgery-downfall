"use client";

import { useTranslations } from "next-intl";
import { type ChangeEvent, type JSX, useId } from "react";
import type { Label } from "@/domain/features/passages/label.ts";
import { TextField } from "@/web/base/field.tsx";

/** Takes a new label, and suggests the ones that the goal already has. */
function LabelField({
  labels,
  value,
  onChange,
  error,
  readOnly,
}: {
  readonly labels: readonly Label[];
  readonly value: string;
  readonly onChange: (value: string) => void;
  readonly error?: string | undefined;
  readonly readOnly: boolean;
}): JSX.Element {
  const t = useTranslations();
  const listId = useId();
  function write(event: ChangeEvent<HTMLInputElement>): void {
    onChange(event.currentTarget.value);
  }
  return (
    <>
      <TextField
        label={t("labels.field")}
        hint={t("labels.hint")}
        autoComplete="off"
        name="label"
        list={listId}
        value={value}
        onChange={write}
        error={error}
        readOnly={readOnly}
      />
      <datalist id={listId}>
        {labels.map(({ id, name }) => (
          <option key={id} value={name} />
        ))}
      </datalist>
    </>
  );
}

export { LabelField };
