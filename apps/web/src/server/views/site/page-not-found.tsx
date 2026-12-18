import Link from "next/link";
import type { JSX } from "react";
import { Button } from "@/client/shared/ui/button.tsx";
import { Panel } from "@/shared/presentation/ui/panel.tsx";
import { SavedChoices } from "@/client/features/appearance/saved-choices.tsx";
import { Heading } from "@/shared/presentation/ui/typography.tsx";
import { LIBRARY_PATH } from "@/shared/domain/routes.ts";
import { PROBLEMS_COPY } from "@/shared/presentation/copy/problems.ts";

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
      <Button asChild={true} variant="secondary">
        <Link href={LIBRARY_PATH}>{PROBLEMS_COPY.grimoiresLink}</Link>
      </Button>
    </Panel>
  );
}

export { PageNotFound };
