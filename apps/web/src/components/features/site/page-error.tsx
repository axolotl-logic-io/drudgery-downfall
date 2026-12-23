"use client";

import { type JSX, useEffect, useSyncExternalStore } from "react";
import { Button } from "@/components/base/button.tsx";
import { ProblemPanel } from "@/components/base/problem-panel.tsx";
import { SavedChoices } from "@/components/features/appearance/saved-choices.tsx";
import { reloadForNewerBuild } from "@/components/features/site/newer-build-reload.ts";
import { PROBLEMS_COPY } from "@/copy/shared/problems.ts";
import { useSettling } from "@/hooks/shared/use-hydrated.ts";
import {
  isUnrecognisedCaseName,
  readAppErrorCase,
  userMessage,
} from "@/shared/errors/app-error.ts";

// The trail band's heading names the page wherever there is a band, and it
// stays in the header when the page fails. Nothing changes it while the
// error shows, so there is nothing to subscribe to.
function subscribeToNothing(): () => void {
  return (): void => undefined;
}

// The trail band marks its heading with data-trail-heading (page-header.tsx),
// so this doesn't depend on how the band is styled.
function hasTrailHeading(): boolean {
  return document.querySelector("[data-trail-heading]") !== null;
}

function hasTrailHeadingOnServer(): boolean {
  return false;
}

// What any page or Server Action that failed shows instead: the failure's
// case message, read from the digest an AppError carries (see app-error.ts),
// under the heading "Something went wrong": the page's heading, or a
// section's under the trail band's. Any other error says only to
// try again later, so the page doesn't say twice that something went
// wrong. A digest that names a case
// this build doesn't know came from a newer build, mid-deploy: the page
// reloads once to pick that build up, and shows the unknown message if it
// already did within the last minute (newer-build-reload.ts).
// SavedChoices restores the browser's appearance if error recovery starts
// with a fresh document.
function PageError({
  error,
  flush = false,
  retry,
}: {
  error: Error & { digest?: string };
  retry: () => void;
  flush?: boolean;
}): JSX.Element {
  useEffect(() => {
    if (isUnrecognisedCaseName(error.digest)) {
      reloadForNewerBuild();
    }
  }, [error.digest]);

  // Its heading's level, under the trail band's or not, is known once hydrated.
  const settling = useSettling();
  const banded = useSyncExternalStore(
    subscribeToNothing,
    hasTrailHeading,
    hasTrailHeadingOnServer,
  );
  let headingLevel: "h1" | "h2" = "h1";
  if (banded) {
    headingLevel = "h2";
  }
  const errorCase = readAppErrorCase(error.digest);
  let message = userMessage(errorCase);
  if (errorCase === "unknown") {
    message = PROBLEMS_COPY.unknownError;
  }
  return (
    <ProblemPanel
      announce={true}
      flush={flush}
      heading={PROBLEMS_COPY.errorHeading}
      headingLevel={headingLevel}
      message={message}
      settling={settling}
    >
      <SavedChoices />
      <Button onClick={retry}>{PROBLEMS_COPY.retry}</Button>
    </ProblemPanel>
  );
}

export { PageError };
