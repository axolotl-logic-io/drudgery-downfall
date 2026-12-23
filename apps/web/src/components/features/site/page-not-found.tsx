import type { JSX } from "react";
import { ProblemPanel } from "@/components/base/problem-panel.tsx";
import { SavedChoices } from "@/components/features/appearance/saved-choices.tsx";
import { PROBLEMS_COPY } from "@/copy/shared/problems.ts";

// What a page that isn't found shows: the message saying what can't be
// found. A page that isn't found while rendering arrives without the
// server-rendered appearance, so SavedChoices applies the saved mode.
function PageNotFound({ message }: { readonly message: string }): JSX.Element {
  return (
    <ProblemPanel heading={PROBLEMS_COPY.notFoundHeading} message={message}>
      <SavedChoices />
    </ProblemPanel>
  );
}

export { PageNotFound };
