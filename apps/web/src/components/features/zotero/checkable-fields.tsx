"use client";

import { type ChangeEvent, type JSX, useCallback } from "react";
import { TextField } from "@/components/base/field.tsx";
import { FieldHint } from "@/components/base/field-hint.tsx";
import { Stack } from "@/components/base/stack.tsx";
import { ZOTERO_COPY } from "@/copy/features/zotero/zotero.ts";

// The checkbox that makes a list checkable, and the tag field it shows.
function CheckableFields({
  checkable,
  tag,
  onCheckable,
  offHint = ZOTERO_COPY.setup.checkableHint,
}: {
  readonly checkable: boolean;
  readonly tag: string | undefined;
  readonly onCheckable: (checkable: boolean) => void;
  // The hint while the list isn't checkable.
  readonly offHint?: string;
}): JSX.Element {
  let hint = offHint;
  if (checkable) {
    hint = ZOTERO_COPY.setup.checkableHint;
  }
  const change = useCallback(
    (event: ChangeEvent<HTMLInputElement>): void => {
      onCheckable(event.target.checked);
    },
    [onCheckable],
  );
  return (
    <Stack as="fieldset" gap={1}>
      <label className="flex min-h-target items-center gap-2">
        <input
          type="checkbox"
          name="checkable"
          checked={checkable}
          onChange={change}
        />
        <span>{ZOTERO_COPY.setup.checkable}</span>
      </label>
      <FieldHint>{hint}</FieldHint>
      {checkable === true && (
        <TextField
          label={ZOTERO_COPY.setup.tag}
          hint={ZOTERO_COPY.setup.tagHint}
          name="tag"
          defaultValue={tag}
          required={true}
          maxLength={100}
        />
      )}
    </Stack>
  );
}

export { CheckableFields };
