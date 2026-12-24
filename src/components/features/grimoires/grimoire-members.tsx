"use client";

import { useRouter } from "next/navigation";
import { type JSX, useId, useRef } from "react";
import { removeFromGrimoireAction } from "@/actions/features/grimoires/membership-actions.ts";
import { reportAsyncEventFailure } from "@/components/base/async-event.ts";
import { FolioDivider } from "@/components/base/folio-divider.tsx";
import { FolioSection } from "@/components/base/folio-section.tsx";
import { EmptyText } from "@/components/base/form-message.tsx";
import { PageWorkspace } from "@/components/base/page-workspace.tsx";
import { SectionHead } from "@/components/base/section-head.tsx";
import { Stack } from "@/components/base/stack.tsx";
import { InviteForm } from "@/components/features/grimoires/grimoire-invite-form.tsx";
import { PersonRow } from "@/components/features/grimoires/grimoire-person-row.tsx";
import { noteLeftGrimoire } from "@/components/features/grimoires/left-grimoire.ts";
import { PassageHeader } from "@/components/features/passages/passage-heading.tsx";
import { GRIMOIRES_PATH } from "@/constants/shared/routes.ts";
import { GRIMOIRE_MEMBERS_COPY } from "@/copy/features/grimoires/grimoire-members.ts";
import type {
  GrimoirePeople,
  GrimoirePerson,
} from "@/domain/features/grimoires/membership.ts";
import type { SavedAction } from "@/domain/shared/action-result.ts";
import type { GrimoireId, UserId } from "@/domain/shared/ids.ts";
import { useGrimoireAction } from "@/hooks/features/grimoires/use-grimoire-action.ts";
import { useNextFocus } from "@/hooks/shared/use-next-focus.ts";
import { useNotification } from "@/hooks/shared/use-notification.ts";

// A grimoire's Members page, laid out like a passage's page under its title in
// the header: how many are in the grimoire, what members share, the invite box,
// then each person under an ornamented rule: the owner first, then members,
// then invitations not accepted yet.
function GrimoireMembers({
  viewer,
  people,
  grimoire,
}: {
  readonly viewer: UserId;
  readonly people: GrimoirePeople;
  readonly grimoire: {
    readonly id: GrimoireId;
    readonly name: string;
  };
}): JSX.Element {
  const { run, busy } = useGrimoireAction(removeFromGrimoireAction);
  const focusNext = useNextFocus(!busy);
  const notify = useNotification();
  const router = useRouter();
  const headingRef = useRef<HTMLHeadingElement>(null);
  const peopleId = useId();
  function removePerson(person: GrimoirePerson): void {
    notify(undefined);
    // The control that was used goes, or is disabled meanwhile.
    focusNext(() => headingRef.current);
    reportAsyncEventFailure(
      run(
        { grimoireId: grimoire.id, person: person.id },
        {
          keep: ({ message }: SavedAction): void => {
            if (person.id !== viewer) {
              notify(message);
            }
          },
          formProblem: (message: string): void => {
            notify(message, { error: true });
          },
        },
      ).then((saved) => {
        if (saved && person.id === viewer) {
          noteLeftGrimoire(grimoire.name);
          router.replace(GRIMOIRES_PATH);
        }
      }),
    );
  }
  const rows = [
    { person: people.owner, role: "owner" as const },
    ...people.members.map((person) => ({ person, role: "member" as const })),
    ...people.invited.map((person) => ({ person, role: "invited" as const })),
  ];
  return (
    <PageWorkspace inset="padded">
      <Stack as="header" gap={2}>
        <PassageHeader count={GRIMOIRE_MEMBERS_COPY.peopleCount(rows.length)} />
        <p className="max-w-prose wrap-anywhere whitespace-pre-line text-muted">
          {GRIMOIRE_MEMBERS_COPY.intro}
        </p>
      </Stack>
      <InviteForm grimoireId={grimoire.id} />
      <FolioDivider />
      <FolioSection aria-labelledby={peopleId}>
        <SectionHead
          as="h3"
          id={peopleId}
          ref={headingRef}
          tabIndex={-1}
          title={GRIMOIRE_MEMBERS_COPY.people}
        />
        <ul aria-label={GRIMOIRE_MEMBERS_COPY.passageLabel}>
          {rows.map(({ person, role }) => (
            <PersonRow
              busy={busy}
              key={`${role}-${person.id}`}
              onRemove={removePerson}
              person={person}
              role={role}
              viewer={viewer}
            />
          ))}
        </ul>
        {rows.length === 1 && (
          <div className="text-sm">
            <EmptyText>{GRIMOIRE_MEMBERS_COPY.alone}</EmptyText>
          </div>
        )}
      </FolioSection>
    </PageWorkspace>
  );
}

export { GrimoireMembers };
