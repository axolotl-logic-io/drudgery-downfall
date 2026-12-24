import type { JSX } from "react";
import { ProblemPanel } from "@/components/base/problem-panel.tsx";
import { PROBLEMS_COPY } from "@/copy/shared/problems.ts";

// What a page that isn't found shows: the message saying what can't be found.
function PageNotFound({ message }: { readonly message: string }): JSX.Element {
  return (
    <ProblemPanel heading={PROBLEMS_COPY.notFoundHeading} message={message} />
  );
}

export { PageNotFound };
