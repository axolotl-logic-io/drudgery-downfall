"use client";

import { useTranslations } from "next-intl";
import { type JSX, useId, useRef } from "react";
import { removeFromGoalAction } from "@/actions/features/goals/membership-actions.ts";
import type { GoalPeople, GoalPerson, RemovedPerson } from "@/domain/features/goals/membership.ts";
import type { GoalId, UserId } from "@/domain/shared/ids.ts";
import { GOALS_PATH } from "@/shared/constants/routes.ts";
import { FolioDivider } from "@/web/base/folio-divider.tsx";
import { FolioSection } from "@/web/base/folio-section.tsx";
import { EmptyText } from "@/web/base/form-message.tsx";
import { PageWorkspace } from "@/web/base/page-workspace.tsx";
import { SectionHead } from "@/web/base/section-head.tsx";
import { Stack } from "@/web/base/stack.tsx";
import { InviteForm } from "@/web/features/goals/goal-invite-form.tsx";
import { PersonRow } from "@/web/features/goals/goal-person-row.tsx";
import { announceOn } from "@/web/features/passages/arrival-note.ts";
import { useAction } from "@/web/shared/use-action.ts";
import { useNextFocus } from "@/web/shared/use-next-focus.ts";

function GoalMembers({
  viewer,
  people,
  goal,
}: {
  readonly viewer: UserId;
  readonly people: GoalPeople;
  readonly goal: {
    readonly id: GoalId;
    readonly name: string;
  };
}): JSX.Element {
  const t = useTranslations();
  const { busy, start } = useAction(t("goalMembers.removeFailed"));
  const focusNext = useNextFocus(!busy);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const peopleId = useId();
  function removePerson({ id, displayName }: GoalPerson): void {
    focusNext(() => headingRef.current);
    const removal = { goalId: goal.id, person: id };
    if (id === viewer) {
      start(() =>
        announceOn(GOALS_PATH, t("goalMembers.left", { name: goal.name }), () =>
          removeFromGoalAction(removal),
        ),
      );
      return;
    }
    start(() => removeFromGoalAction(removal), {
      notice: ({ removed }: RemovedPerson): string =>
        t(`goalMembers.removed.${removed}`, { name: displayName }),
    });
  }
  const rows = [
    { person: people.owner, role: "owner" as const },
    ...people.members.map((person) => ({ person, role: "member" as const })),
    ...people.invited.map((person) => ({ person, role: "invited" as const })),
  ];
  return (
    <PageWorkspace inset="padded">
      <Stack as="header" gap={2}>
        <p className="flex min-h-target items-center text-muted">
          {t("goalMembers.peopleCount", { count: rows.length })}
        </p>
        <p className="max-w-prose wrap-anywhere whitespace-pre-line text-muted">
          {t("goalMembers.intro")}
        </p>
      </Stack>
      <InviteForm goalId={goal.id} />
      <FolioDivider />
      <FolioSection aria-labelledby={peopleId}>
        <SectionHead
          as="h3"
          id={peopleId}
          ref={headingRef}
          tabIndex={-1}
          title={t("goalMembers.people")}
        />
        <ul aria-label={t("goalMembers.peopleLabel")}>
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
            <EmptyText>
              {t("goalMembers.alone", {
                field: t("goalMembers.emailLabel"),
                button: t("goalMembers.invite"),
              })}
            </EmptyText>
          </div>
        )}
      </FolioSection>
    </PageWorkspace>
  );
}

export { GoalMembers };
