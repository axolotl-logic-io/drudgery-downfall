import { useTranslations } from "next-intl";
import type { JSX } from "react";
import { ProblemPanel } from "@/web/base/problem-panel.tsx";

/** What the link of a fight that no longer exists opens. */
function MissingSkirmish(): JSX.Element {
  const t = useTranslations();
  return (
    <ProblemPanel as="h2" heading={t("skirmish.missingHeading")} message={t("skirmish.missing")} />
  );
}

export { MissingSkirmish };
