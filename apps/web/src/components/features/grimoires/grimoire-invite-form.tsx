"use client";

import { type JSX, type SubmitEvent, useCallback, useId, useRef } from "react";
import { inviteToGrimoireAction } from "@/actions/features/grimoires/membership-actions.ts";
import {
  AddBox,
  AddBoxError,
  AddBoxField,
  AddBoxHint,
  AddBoxRow,
} from "@/components/base/add-box.tsx";
import { Button } from "@/components/base/button.tsx";
import { GRIMOIRE_MEMBERS_COPY } from "@/copy/features/grimoires/grimoire-members.ts";
import type { SavedGrimoireAction } from "@/domain/features/grimoires/grimoire-action.ts";
import type { GrimoireId } from "@/domain/shared/ids.ts";
import { useGrimoireAction } from "@/hooks/features/grimoires/use-grimoire-action.ts";
import { useNotification } from "@/hooks/shared/use-notification.ts";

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
          // Keep an address typed while the invitation went out.
          if (saved && emailRef.current?.value.trim() === email) {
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
      <AddBoxHint id={hintId}>{GRIMOIRE_MEMBERS_COPY.emailHint}</AddBoxHint>
      {problem !== undefined && (
        <AddBoxError id={errorId}>{problem}</AddBoxError>
      )}
    </AddBox>
  );
}

export { InviteForm };
