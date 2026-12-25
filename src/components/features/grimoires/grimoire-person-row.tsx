"use client";

import { useTranslations } from "next-intl";
import type { ComponentProps, JSX } from "react";
import { Button } from "@/components/base/button.tsx";
import { ConfirmDialog } from "@/components/base/confirm-dialog.tsx";
import { mergeClasses } from "@/components/base/merge-classes.ts";
import { Seal } from "@/components/features/grimoires/seal.tsx";
import type { GrimoirePerson } from "@/domain/features/grimoires/membership.ts";
import type { UserId } from "@/domain/shared/ids.ts";
import { nameInitial } from "@/util/features/grimoires/name-initial.ts";

type Role = "owner" | "member" | "invited";

const ROLE_STYLES: Readonly<Record<Role, string>> = {
  owner:
    "inline-flex items-center gap-1.5 self-start text-primary before:size-1 before:rotate-45 before:bg-primary",
  member: "text-muted",
  invited: "text-muted italic",
};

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
  const t = useTranslations();
  function remove(): void {
    onRemove(person);
  }
  if (role === "owner") {
    return null;
  }
  if (role === "invited") {
    return (
      <Button
        aria-label={t("grimoireMembers.withdrawLabel", {
          name: person.displayName,
        })}
        busy={busy}
        onClick={remove}
        tone="danger"
        variant="link"
      >
        {t("grimoireMembers.withdraw")}
      </Button>
    );
  }
  const name = person.displayName;
  let trigger = (
    <Button
      aria-label={t("grimoireMembers.removeLabel", { name })}
      busy={busy}
      tone="danger"
      variant="link"
    >
      {t("grimoireMembers.remove")}
    </Button>
  );
  let copy: Pick<
    ComponentProps<typeof ConfirmDialog>,
    "title" | "description" | "confirmLabel"
  > = {
    title: t("grimoireMembers.removeTitle", { name }),
    description: t("grimoireMembers.removeConfirm", { name }),
    confirmLabel: t("grimoireMembers.remove"),
  };
  if (person.id === viewer) {
    trigger = (
      <Button busy={busy} tone="danger" variant="secondary">
        {t("grimoireMembers.leave")}
      </Button>
    );
    copy = {
      title: t("grimoireMembers.leaveTitle"),
      description: t("grimoireMembers.leaveConfirm"),
      confirmLabel: t("grimoireMembers.leave"),
    };
  }
  return (
    <ConfirmDialog
      {...copy}
      cancelLabel={t("grimoireMembers.cancel")}
      trigger={trigger}
      onConfirm={remove}
      focusHandledOnConfirm={true}
      tone="danger"
    />
  );
}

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
  const t = useTranslations();
  const tone: "filled" | "pending" = role === "invited" ? "pending" : "filled";
  let name = person.displayName;
  if (person.id === viewer) {
    name = t("grimoireMembers.you", { name });
  }
  return (
    <li className="grid grid-cols-control-row items-center gap-3 rounded-control p-2.5 not-first:rounded-t-none not-first:border-t not-first:border-line-row hover:bg-field/60">
      <Seal tone={tone}>{nameInitial(person.displayName)}</Seal>
      <span className="flex min-w-0 flex-col">
        <span className="font-heading font-semibold wrap-anywhere">{name}</span>
        <span className={mergeClasses("text-sm", ROLE_STYLES[role])}>
          {t(`grimoireMembers.${role}`)}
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
