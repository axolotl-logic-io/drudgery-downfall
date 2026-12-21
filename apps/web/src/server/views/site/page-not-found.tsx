import Link from "next/link";
import type { JSX } from "react";
import { SavedChoices } from "@/client/features/appearance/saved-choices.tsx";
import { GRIMOIRES_PATH } from "@/shared/domain/routes.ts";
import { PROBLEMS_COPY } from "@/shared/presentation/copy/problems.ts";
import { buttonAppearance } from "@/shared/presentation/ui/button-appearance.ts";
import { Panel } from "@/shared/presentation/ui/panel.tsx";
import { Heading } from "@/shared/presentation/ui/typography.tsx";

// What a page that isn't found shows: the message saying what can't be
// found and a way back to the quests. A page that isn't found while
// rendering arrives without the server-rendered appearance, so SavedChoices
// applies the saved mode.
function PageNotFound({ message }: { readonly message: string }): JSX.Element {
  return (
    <Panel className="flex flex-col items-start gap-4" emphasis="feature">
      <SavedChoices />
      <Heading as="h1" size="page">
        {PROBLEMS_COPY.notFoundHeading}
      </Heading>
      <p>{message}</p>
      <Link
        href={GRIMOIRES_PATH}
        {...buttonAppearance({ variant: "secondary" })}
      >
        {PROBLEMS_COPY.grimoiresLink}
      </Link>
    </Panel>
  );
}

export { PageNotFound };
