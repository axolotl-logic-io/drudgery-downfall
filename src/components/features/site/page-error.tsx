"use client";

import { useTranslations } from "next-intl";
import { type JSX, useEffect, useSyncExternalStore } from "react";
import { Button } from "@/components/base/button.tsx";
import { ProblemPanel } from "@/components/base/problem-panel.tsx";
import { reportShownError } from "@/components/features/analytics/error-tracking.ts";
import { reloadForNewerBuild } from "@/components/features/site/newer-build-reload.ts";
import { useSettling } from "@/hooks/shared/use-hydrated.ts";
import {
  isUnrecognisedCaseName,
  readAppErrorCase,
} from "@/util/shared/app-error.ts";

function subscribeToNothing(): () => void {
  return (): void => undefined;
}

function hasTrailHeading(): boolean {
  return document.querySelector("[data-trail-heading]") !== null;
}

function hasTrailHeadingOnServer(): boolean {
  return false;
}

function PageError({
  error,
  flush = false,
  onRetry,
}: {
  error: Error & { digest?: string };
  onRetry: () => void;
  flush?: boolean;
}): JSX.Element {
  const t = useTranslations();
  // This runs before the reload below, which would lose the error.
  useEffect(() => {
    reportShownError(error);
  }, [error]);
  useEffect(() => {
    if (isUnrecognisedCaseName(error.digest)) {
      reloadForNewerBuild();
    }
  }, [error.digest]);

  const settling = useSettling();
  const banded = useSyncExternalStore(
    subscribeToNothing,
    hasTrailHeading,
    hasTrailHeadingOnServer,
  );
  const headingLevel: "h1" | "h2" = banded ? "h2" : "h1";
  const errorCase = readAppErrorCase(error.digest);
  let message: string;
  if (errorCase === "unknown") {
    message = t("problems.unknownError");
  } else if (errorCase === "database-query-failed") {
    message = t("problems.queryFailed");
  } else {
    message = t(`problems.cases.${errorCase}`);
  }
  return (
    <ProblemPanel
      announce={true}
      flush={flush}
      heading={t("problems.errorHeading")}
      as={headingLevel}
      message={message}
      settling={settling}
    >
      <Button onClick={onRetry}>{t("problems.retry")}</Button>
    </ProblemPanel>
  );
}

export { PageError };
