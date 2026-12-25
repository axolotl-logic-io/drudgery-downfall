"use client";

import { useTranslations } from "next-intl";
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
import { announceOn } from "@/components/features/passages/arrival-note.ts";
import { GRIMOIRES_PATH } from "@/constants/shared/routes.ts";
import type {
  GrimoirePeople,
  GrimoirePerson,
} from "@/domain/features/grimoires/membership.ts";
import type { ActionResult } from "@/domain/shared/action-result.ts";
import type { GrimoireId, UserId } from "@/domain/shared/ids.ts";
import { useNextFocus } from "@/hooks/shared/use-next-focus.ts";
import { useNotification } from "@/hooks/shared/use-notification.ts";
import { useRequest } from "@/hooks/shared/use-request.ts";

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
  const t = useTranslations();
  const { busy, request } = useRequest(t("grimoireMembers.removeFailed"));
  const focusNext = useNextFocus(!busy);
  const notify = useNotification();
  const headingRef = useRef<HTMLHeadingElement>(null);
  const peopleId = useId();
  function removePerson({ id, displayName }: GrimoirePerson): void {
    focusNext(() => headingRef.current);
    const removal = { grimoireId: grimoire.id, person: id };
    if (id === viewer) {
      reportAsyncEventFailure(
        request(() =>
          announceOn(
            GRIMOIRES_PATH,
            t("grimoireMembers.left", { name: grimoire.name }),
            () => removeFromGrimoireAction(removal),
          ),
        ),
      );
      return;
    }
    reportAsyncEventFailure(
      request(async (): Promise<ActionResult> => {
        const result = await removeFromGrimoireAction(removal);
        if (result.kind === "saved") {
          notify(
            t(`grimoireMembers.removed.${result.removed}`, {
              name: displayName,
            }),
          );
        }
        return result;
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
        <p className="flex min-h-target items-center text-muted">
          {t("grimoireMembers.peopleCount", { count: rows.length })}
        </p>
        <p className="max-w-prose wrap-anywhere whitespace-pre-line text-muted">
          {t("grimoireMembers.intro")}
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
          title={t("grimoireMembers.people")}
        />
        <ul aria-label={t("grimoireMembers.peopleLabel")}>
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
              {t("grimoireMembers.alone", {
                field: t("grimoireMembers.emailLabel"),
                button: t("grimoireMembers.invite"),
              })}
            </EmptyText>
          </div>
        )}
      </FolioSection>
    </PageWorkspace>
  );
}

export { GrimoireMembers };
