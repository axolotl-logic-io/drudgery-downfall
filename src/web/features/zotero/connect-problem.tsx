import { useTranslations } from "next-intl";
import type { JSX } from "react";
import type { ZoteroOutcome } from "@/domain/features/zotero/zotero-setup.ts";
import { Alert } from "@/web/base/form-message.tsx";
import { KeyWarning } from "@/web/features/zotero/key-warning.tsx";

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
