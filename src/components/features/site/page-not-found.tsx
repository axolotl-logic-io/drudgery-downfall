import { useTranslations } from "next-intl";
import type { JSX } from "react";
import { ProblemPanel } from "@/components/base/problem-panel.tsx";

function PageNotFound({ message }: { readonly message: string }): JSX.Element {
  const t = useTranslations();
  return (
    <ProblemPanel heading={t("problems.notFoundHeading")} message={message} />
  );
}

export { PageNotFound };
