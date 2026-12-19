"use client";

import type { Route } from "next";
import { useRouter } from "next/navigation";
import { type JSX, type SubmitEvent, useCallback, useId, useRef } from "react";
import {
  inviteToGrimoireAction,
  removeFromGrimoireAction,
} from "@/actions/grimoires/membership-actions.ts";
import { noteLeftGrimoire } from "@/client/features/grimoires/left-grimoire.ts";
import { Button } from "@/client/shared/ui/button.tsx";
import { ConfirmDialog } from "@/client/shared/ui/confirm-dialog.tsx";
import { useNotification } from "@/client/shared/ui/use-notification.ts";
import { useGrimoireAction } from "@/client/shared/use-grimoire-action.ts";
import type { SavedGrimoireAction } from "@/shared/contracts/grimoire-action.ts";
import type {
  GrimoirePeople,
  GrimoirePerson,
} from "@/shared/contracts/grimoires/membership.ts";
import type { GrimoireId, UserId } from "@/shared/domain/ids.ts";
import { HOME_PATH } from "@/shared/domain/routes.ts";
import { GRIMOIRE_MEMBERS_COPY } from "@/shared/presentation/copy/grimoire-members.ts";
import { PassageTitle } from "@/shared/presentation/passages/passage-heading.tsx";
import {
  AddBox,
  AddBoxField,
  AddBoxHint,
  AddBoxRow,
} from "@/shared/presentation/ui/add-box.tsx";
import { BackLink } from "@/shared/presentation/ui/back-link.tsx";
import { FolioDivider } from "@/shared/presentation/ui/folio-divider.tsx";
import { Alert } from "@/shared/presentation/ui/form-message.tsx";
import { PageWorkspace } from "@/shared/presentation/ui/page-workspace.tsx";
import { Seal } from "@/shared/presentation/ui/seal.tsx";

type Role = "owner" | "member" | "invited";

const ROLE_LABELS: Readonly<Record<Role, string>> = {
  owner: GRIMOIRE_MEMBERS_COPY.owner,
  member: GRIMOIRE_MEMBERS_COPY.member,
  invited: GRIMOIRE_MEMBERS_COPY.invited,
};

interface PersonWithRole {
  readonly person: GrimoirePerson;
  readonly role: Role;
}

function withRole(person: GrimoirePerson, role: Role): PersonWithRole {
  return { person, role };
}

// The control that takes a person out of the quest: Leave for the viewer's
// own membership, Remove for another member, each confirmed first since it
// ends their access; Withdraw for a pending invitation. The owner has none.
function RemoveControl({
  person,
  role,
  viewer,
  busy,
  onRemove,
}: {
  readonly person: GrimoirePerson;
  readonly role: Role;
  readonly viewer: UserId;
  readonly busy: boolean;
  readonly onRemove: (person: GrimoirePerson, role: Role) => void;
}): JSX.Element | null {
  const remove = useCallback((): void => {
    onRemove(person, role);
  }, [onRemove, person, role]);
  if (role === "owner") {
    return null;
  }
  if (role === "invited") {
    return (
      <Button
        aria-label={GRIMOIRE_MEMBERS_COPY.withdrawLabel(person.displayName)}
        busy={busy}
        disabled={busy}
        onClick={remove}
        variant="link"
      >
        {GRIMOIRE_MEMBERS_COPY.withdraw}
      </Button>
    );
  }
  if (person.id === viewer) {
    return (
      <ConfirmDialog
        trigger={
          <Button busy={busy} disabled={busy} variant="secondary">
            {GRIMOIRE_MEMBERS_COPY.leave}
          </Button>
        }
        title={GRIMOIRE_MEMBERS_COPY.leave}
        description={GRIMOIRE_MEMBERS_COPY.leaveConfirm}
        confirmLabel={GRIMOIRE_MEMBERS_COPY.leaveConfirmButton}
        cancelLabel={GRIMOIRE_MEMBERS_COPY.leaveCancel}
        onConfirm={remove}
        focusHandledOnConfirm={true}
        variant="danger"
      />
    );
  }
  return (
    <ConfirmDialog
      trigger={
        <Button
          aria-label={GRIMOIRE_MEMBERS_COPY.removeLabel(person.displayName)}
          busy={busy}
          disabled={busy}
          variant="link"
        >
          {GRIMOIRE_MEMBERS_COPY.remove}
        </Button>
      }
      title={GRIMOIRE_MEMBERS_COPY.removeLabel(person.displayName)}
      description={GRIMOIRE_MEMBERS_COPY.removeConfirm(person.displayName)}
      confirmLabel={GRIMOIRE_MEMBERS_COPY.remove}
      cancelLabel={GRIMOIRE_MEMBERS_COPY.removeCancel}
      onConfirm={remove}
      focusHandledOnConfirm={true}
      variant="danger"
    />
  );
}

// The first letter of a person's name, for their seal.
function initialOf(name: string): string {
  return Array.from(name.trim()).at(0)?.toLocaleUpperCase() ?? "";
}

// One person in the quest: a seal with their initial, their name over
// their role, and the control that takes them out, at the row's end.
function PersonRow({
  person,
  role,
  viewer,
  busy,
  onRemove,
}: {
  readonly person: GrimoirePerson;
  readonly role: Role;
  readonly viewer: UserId;
  readonly busy: boolean;
  readonly onRemove: (person: GrimoirePerson, role: Role) => void;
}): JSX.Element {
  let name = person.displayName;
  if (person.id === viewer) {
    name = GRIMOIRE_MEMBERS_COPY.you(name);
  }
  return (
    <li
      className="group grid grid-cols-control-row items-center gap-3 rounded-control not-first:rounded-t-none not-first:border-line/30 not-first:border-t p-2.5 hover:bg-field/60"
      data-role={role}
    >
      <Seal className="font-normal group-data-[role=invited]:border group-data-[role=invited]:border-line group-data-[role=invited]:border-dashed group-data-[role=invited]:bg-transparent group-data-[role=invited]:text-muted">
        {initialOf(person.displayName)}
      </Seal>
      <span className="flex min-w-0 flex-col">
        <span className="wrap-anywhere font-heading font-semibold">{name}</span>
        <span className="text-muted text-sm group-data-[role=owner]:inline-flex group-data-[role=owner]:items-center group-data-[role=owner]:gap-1.5 group-data-[role=owner]:self-start group-data-[role=owner]:text-primary group-data-[role=invited]:italic group-data-[role=owner]:before:size-1 group-data-[role=owner]:before:rotate-45 group-data-[role=owner]:before:bg-primary">
          {ROLE_LABELS[role]}
        </span>
      </span>
      <RemoveControl
        busy={busy}
        onRemove={onRemove}
        person={person}
        role={role}
        viewer={viewer}
      />
    </li>
  );
}

function InviteForm({
  questId,
}: {
  readonly questId: GrimoireId;
}): JSX.Element {
  const { run, busy, problem } = useGrimoireAction(inviteToGrimoireAction);
  const notify = useNotification();
  const emailRef = useRef<HTMLInputElement>(null);
  const submit = useCallback(
    (event: SubmitEvent<HTMLFormElement>): void => {
      event.preventDefault();
      const form = event.currentTarget;
      const email = emailRef.current?.value.trim() ?? "";
      notify(undefined);
      run(
        { questId, email },
        {
          keep: ({ message }: SavedGrimoireAction): void => {
            notify(message);
          },
        },
      )
        .then((saved) => {
          if (saved) {
            form.reset();
          }
        })
        .catch(() => undefined)
        // The Invite button is disabled while the invitation goes out,
        // which would drop its focus, so each answer returns focus to the
        // address.
        .finally(() => emailRef.current?.focus());
    },
    [notify, questId, run],
  );
  const hintId = useId();
  const errorId = useId();
  let label: string = GRIMOIRE_MEMBERS_COPY.invite;
  if (busy) {
    label = GRIMOIRE_MEMBERS_COPY.inviting;
  }
  let describedBy = hintId;
  if (problem !== undefined) {
    describedBy = `${hintId} ${errorId}`;
  }
  return (
    <AddBox
      aria-label={GRIMOIRE_MEMBERS_COPY.inviteLabel}
      noValidate={true}
      onSubmit={submit}
    >
      <AddBoxRow icon="people">
        <AddBoxField
          ref={emailRef}
          aria-label={GRIMOIRE_MEMBERS_COPY.emailLabel}
          aria-describedby={describedBy}
          aria-invalid={problem !== undefined}
          placeholder={GRIMOIRE_MEMBERS_COPY.emailLabel}
          name="email"
          type="email"
          autoComplete="off"
          required={true}
        />
        <Button busy={busy} disabled={busy} type="submit">
          {label}
        </Button>
      </AddBoxRow>
      <AddBoxHint id={hintId} className="text-muted">
        {GRIMOIRE_MEMBERS_COPY.emailHint}
      </AddBoxHint>
      {problem !== undefined && (
        <Alert id={errorId} variant="inline">
          {problem}
        </Alert>
      )}
    </AddBox>
  );
}

// A quest's Members page, laid out like a list's page: a link
// back to the quest, the title with how many are in the quest, what
// members share, the invite box, then each person under an ornamented
// rule: the owner first, then members, then invitations not accepted yet.
function GrimoireMembers({
  viewer,
  people,
  quest,
  back,
}: {
  readonly viewer: UserId;
  readonly people: GrimoirePeople;
  readonly quest: {
    readonly id: GrimoireId;
    readonly name: string;
  };
  // The quest's overview, which the link back returns to.
  readonly back: Route;
}): JSX.Element {
  const { run, busy } = useGrimoireAction(removeFromGrimoireAction);
  const notify = useNotification();
  const router = useRouter();
  const headingRef = useRef<HTMLHeadingElement>(null);
  const peopleId = useId();
  const removePerson = useCallback(
    (person: GrimoirePerson): void => {
      notify(undefined);
      run(
        { questId: quest.id, person: person.id },
        {
          keep: ({ message }: SavedGrimoireAction): void => {
            if (person.id !== viewer) {
              notify(message);
            }
          },
          formProblem: (message: string): void => {
            notify(message, { error: true });
          },
        },
      )
        .then((saved) => {
          if (saved && person.id === viewer) {
            noteLeftGrimoire(quest.name);
            router.replace(HOME_PATH);
          }
        })
        .catch(() => undefined)
        // The control that was used is gone or was disabled meanwhile.
        .finally(() => headingRef.current?.focus());
    },
    [notify, quest.id, quest.name, router, run, viewer],
  );
  const rows: PersonWithRole[] = [
    { person: people.owner, role: "owner" },
    ...people.members.map((person) => withRole(person, "member")),
    ...people.invited.map((person) => withRole(person, "invited")),
  ];
  return (
    <PageWorkspace inset="quest">
      <header className="flex min-w-0 flex-col">
        <BackLink
          href={back}
          aria-label={GRIMOIRE_MEMBERS_COPY.back(quest.name)}
        >
          {quest.name}
        </BackLink>
        <PassageTitle
          title={GRIMOIRE_MEMBERS_COPY.heading}
          count={GRIMOIRE_MEMBERS_COPY.peopleCount(rows.length)}
          headingRef={headingRef}
        />
        <p className="wrap-anywhere mt-2 max-w-prose whitespace-pre-line text-muted">
          {GRIMOIRE_MEMBERS_COPY.intro}
        </p>
      </header>
      <InviteForm questId={quest.id} />
      <FolioDivider />
      <section
        aria-labelledby={peopleId}
        className="flex min-w-0 list-section flex-col"
      >
        <div className="-me-2 mb-1 flex items-center gap-x-3">
          <h3
            className="flex min-w-0 flex-1 items-center gap-2 font-heading font-semibold text-muted text-sm uppercase tracking-wider sm:flex-initial sm:shrink"
            id={peopleId}
          >
            <span className="flex min-h-(--target-size) items-center text-foreground">
              {GRIMOIRE_MEMBERS_COPY.people}
            </span>
          </h3>
          <span
            aria-hidden={true}
            className="border-t-(length:--rule-width) hidden min-w-4 flex-1 border-line/45 sm:block"
          />
        </div>
        <ul
          aria-label={GRIMOIRE_MEMBERS_COPY.passageLabel}
          className="flex min-w-0 flex-col"
        >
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
      </section>
    </PageWorkspace>
  );
}

export { GrimoireMembers };
