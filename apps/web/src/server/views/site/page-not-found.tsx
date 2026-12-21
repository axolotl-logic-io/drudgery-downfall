import type { JSX } from "react";
import { SavedChoices } from "@/client/features/appearance/saved-choices.tsx";
import { PROBLEMS_COPY } from "@/shared/presentation/copy/problems.ts";
import { ProblemPanel } from "@/shared/presentation/ui/problem-panel.tsx";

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
