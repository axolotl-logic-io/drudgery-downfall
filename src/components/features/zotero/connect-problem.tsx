import { useTranslations } from "next-intl";
import type { JSX } from "react";
import { Alert } from "@/components/base/form-message.tsx";
import { KeyWarning } from "@/components/features/zotero/key-warning.tsx";
import type { ZoteroOutcome } from "@/domain/features/zotero/zotero-setup.ts";

function ConnectProblem({
  outcome,
}: {
  readonly outcome: ZoteroOutcome | undefined;
}): JSX.Element | undefined {
  const t = useTranslations();
  if (outcome === "no-library") {
    return <Alert>{t("zotero.setup.noLibrary")}</Alert>;
  }
  if (outcome === "earlier-key-kept") {
    return (
      <Alert>
        <KeyWarning>{t("zotero.setup.earlierKeyKept")}</KeyWarning>
      </Alert>
    );
  }
  return undefined;
}

export { ConnectProblem };
