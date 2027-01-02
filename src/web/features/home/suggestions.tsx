import { useTranslations } from "next-intl";
import { type JSX, useId } from "react";
import { Stack } from "@/web/base/stack.tsx";
import { Heading } from "@/web/base/typography.tsx";
import { HomeInbox } from "@/web/features/inbox/home-inbox.tsx";
import type { InboxChoices } from "@/web/features/inbox/inbox.tsx";
import { UnsnoozeButton } from "@/web/features/inbox/inbox-items.tsx";

/** What the user can do today. The button that adds a subgoal is elsewhere on Home. */
function Suggestions({ moveGoals }: InboxChoices): JSX.Element {
  const t = useTranslations();
  const headingId = useId();
  return (
    <Stack aria-labelledby={headingId} as="section" gap={2}>
      <div className="flex min-h-target flex-wrap items-center justify-between gap-x-4">
        <Heading className="text-primary" id={headingId}>
          {t("home.widgets.inbox.name")}
        </Heading>
        <UnsnoozeButton />
      </div>
      <HomeInbox moveGoals={moveGoals} />
    </Stack>
  );
}

export { Suggestions };
