"use client";

import { type JSX, useEffect, useSyncExternalStore } from "react";
import { Button } from "@/components/base/button.tsx";
import { ProblemPanel } from "@/components/base/problem-panel.tsx";
import { reloadForNewerBuild } from "@/components/features/site/newer-build-reload.ts";
import { PROBLEMS_COPY } from "@/copy/shared/problems.ts";
import { useSettling } from "@/hooks/shared/use-hydrated.ts";
import {
  isUnrecognisedCaseName,
  readAppErrorCase,
  userMessage,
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
    message = PROBLEMS_COPY.unknownError;
  } else if (errorCase === "database-query-failed") {
    message = PROBLEMS_COPY.queryFailed;
  } else {
    message = userMessage(errorCase);
  }
  return (
    <ProblemPanel
      announce={true}
      flush={flush}
      heading={PROBLEMS_COPY.errorHeading}
      as={headingLevel}
      message={message}
      settling={settling}
    >
      <Button onClick={onRetry}>{PROBLEMS_COPY.retry}</Button>
    </ProblemPanel>
  );
}

export { PageError };
