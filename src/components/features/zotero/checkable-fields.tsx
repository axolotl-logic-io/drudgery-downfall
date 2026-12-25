import { useTranslations } from "next-intl";
import type { JSX } from "react";
import { ChoiceField } from "@/components/base/choice-input.tsx";

function CheckableFields({
  defaultChecked,
}: {
  readonly defaultChecked: boolean;
}): JSX.Element {
  const t = useTranslations();
  return (
    <ChoiceField
      type="checkbox"
      name="checkable"
      label={t("zotero.setup.checkable")}
      hint={t("zotero.setup.checkableHint")}
      defaultChecked={defaultChecked}
    />
  );
}

export { CheckableFields };
