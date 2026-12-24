import type { JSX } from "react";
import { ChoiceField } from "@/components/base/choice-input.tsx";
import { ZOTERO_COPY } from "@/copy/features/zotero/zotero.ts";

// The checkbox that makes a passage checkable.
function CheckableFields({
  defaultChecked,
}: {
  readonly defaultChecked: boolean;
}): JSX.Element {
  return (
    <ChoiceField
      type="checkbox"
      name="checkable"
      label={ZOTERO_COPY.setup.checkable}
      hint={ZOTERO_COPY.setup.checkableHint}
      defaultChecked={defaultChecked}
    />
  );
}

export { CheckableFields };
