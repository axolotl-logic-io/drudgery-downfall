"use client";

import { type ComponentProps, type JSX, useCallback } from "react";
import { Button } from "@/components/base/button.tsx";
import { ConfirmDialog } from "@/components/base/confirm-dialog.tsx";
import { Seal } from "@/components/features/grimoires/seal.tsx";
import { GRIMOIRE_MEMBERS_COPY } from "@/copy/features/grimoires/grimoire-members.ts";
import type { GrimoirePerson } from "@/domain/features/grimoires/membership.ts";
import type { UserId } from "@/domain/shared/ids.ts";

type Role = "owner" | "member" | "invited";

const ROLE_LABELS: Readonly<Record<Role, string>> = {
  owner: GRIMOIRE_MEMBERS_COPY.owner,
  member: GRIMOIRE_MEMBERS_COPY.member,
  invited: GRIMOIRE_MEMBERS_COPY.invited,
};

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
  readonly onRemove: (person: GrimoirePerson) => void;
}): JSX.Element | null {
  const remove = useCallback((): void => {
    onRemove(person);
  }, [onRemove, person]);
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
  const name = person.displayName;
  let trigger = (
    <Button
      aria-label={GRIMOIRE_MEMBERS_COPY.removeLabel(name)}
      busy={busy}
      disabled={busy}
      variant="link"
    >
      {GRIMOIRE_MEMBERS_COPY.remove}
    </Button>
  );
  let copy: Pick<
    ComponentProps<typeof ConfirmDialog>,
    "title" | "description" | "confirmLabel" | "cancelLabel"
  > = {
    title: GRIMOIRE_MEMBERS_COPY.removeLabel(name),
    description: GRIMOIRE_MEMBERS_COPY.removeConfirm(name),
    confirmLabel: GRIMOIRE_MEMBERS_COPY.remove,
    cancelLabel: GRIMOIRE_MEMBERS_COPY.removeCancel,
  };
  if (person.id === viewer) {
    trigger = (
      <Button busy={busy} disabled={busy} variant="secondary">
        {GRIMOIRE_MEMBERS_COPY.leave}
      </Button>
    );
    copy = {
      title: GRIMOIRE_MEMBERS_COPY.leave,
      description: GRIMOIRE_MEMBERS_COPY.leaveConfirm,
      confirmLabel: GRIMOIRE_MEMBERS_COPY.leaveConfirmButton,
      cancelLabel: GRIMOIRE_MEMBERS_COPY.leaveCancel,
    };
  }
  return (
    <ConfirmDialog
      {...copy}
      trigger={trigger}
      onConfirm={remove}
      focusHandledOnConfirm={true}
      tone="danger"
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
  readonly onRemove: (person: GrimoirePerson) => void;
}): JSX.Element {
  let tone: "filled" | "pending" = "filled";
  if (role === "invited") {
    tone = "pending";
  }
  let name = person.displayName;
  if (person.id === viewer) {
    name = GRIMOIRE_MEMBERS_COPY.you(name);
  }
  return (
    <li
      className="group grid grid-cols-control-row items-center gap-3 rounded-control p-2.5 not-first:rounded-t-none not-first:border-t not-first:border-line/30 hover:bg-field/60"
      data-role={role}
    >
      <Seal tone={tone}>{initialOf(person.displayName)}</Seal>
      <span className="flex min-w-0 flex-col">
        <span className="font-heading font-semibold wrap-anywhere">{name}</span>
        <span className="text-sm text-muted group-data-[role=invited]:italic group-data-[role=owner]:inline-flex group-data-[role=owner]:items-center group-data-[role=owner]:gap-1.5 group-data-[role=owner]:self-start group-data-[role=owner]:text-primary group-data-[role=owner]:before:size-1 group-data-[role=owner]:before:rotate-45 group-data-[role=owner]:before:bg-primary">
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

export { PersonRow };
