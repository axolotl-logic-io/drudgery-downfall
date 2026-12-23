import type { JSX } from "react";
import { FieldHint } from "@/components/base/field-hint.tsx";
import { Stack } from "@/components/base/stack.tsx";
import { ZOTERO_COPY } from "@/copy/features/zotero/zotero.ts";

// The checkbox that makes a list checkable.
function CheckableFields({
  defaultChecked,
}: {
  readonly defaultChecked: boolean;
}): JSX.Element {
  return (
    <Stack gap={1}>
      <label className="flex min-h-target items-center gap-2">
        <input
          type="checkbox"
          name="checkable"
          defaultChecked={defaultChecked}
        />
        <span>{ZOTERO_COPY.setup.checkable}</span>
      </label>
      <FieldHint>{ZOTERO_COPY.setup.checkableHint}</FieldHint>
    </Stack>
  );
}

export { CheckableFields };
