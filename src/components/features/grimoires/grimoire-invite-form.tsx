"use client";

import { type JSX, type SubmitEvent, useId, useRef, useState } from "react";
import { inviteToGrimoireAction } from "@/actions/features/grimoires/membership-actions.ts";
import {
  AddBox,
  AddBoxError,
  AddBoxField,
  AddBoxHint,
  AddBoxRow,
} from "@/components/base/add-box.tsx";
import { reportAsyncEventFailure } from "@/components/base/async-event.ts";
import { Button } from "@/components/base/button.tsx";
import { GRIMOIRE_MEMBERS_COPY } from "@/copy/features/grimoires/grimoire-members.ts";
import { PASSAGES_COPY } from "@/copy/features/passages/passages.ts";
import type { ActionResult } from "@/domain/shared/action-result.ts";
import type { GrimoireId } from "@/domain/shared/ids.ts";
import { useNextFocus } from "@/hooks/shared/use-next-focus.ts";
import { useNotification } from "@/hooks/shared/use-notification.ts";
import { useRequest } from "@/hooks/shared/use-request.ts";

function InviteForm({
  grimoireId,
}: {
  readonly grimoireId: GrimoireId;
}): JSX.Element {
  const [problem, setProblem] = useState<string | undefined>();
  const { busy, request } = useRequest(PASSAGES_COPY.saveFailed, setProblem);
  const focusNext = useNextFocus(!busy);
  const notify = useNotification();
  const emailRef = useRef<HTMLInputElement>(null);
  function submit(event: SubmitEvent<HTMLFormElement>): void {
    event.preventDefault();
    const form = event.currentTarget;
    const email = emailRef.current?.value.trim() ?? "";
    notify(undefined);
    // Each answer moves focus to the address, to fix it or to invite another.
    focusNext(() => emailRef.current);
    reportAsyncEventFailure(
      request(async (): Promise<ActionResult> => {
        const result = await inviteToGrimoireAction({ grimoireId, email });
        if (result.kind === "saved") {
          notify(result.message);
        }
        return result;
      }).then((saved) => {
        // Keep an address typed while the invitation went out.
        if (saved && emailRef.current?.value.trim() === email) {
          form.reset();
        }
      }),
    );
  }
  const hintId = useId();
  const errorId = useId();
  const label: string = busy
    ? GRIMOIRE_MEMBERS_COPY.inviting
    : GRIMOIRE_MEMBERS_COPY.invite;
  const describedBy = problem === undefined ? hintId : `${hintId} ${errorId}`;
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
        <Button busy={busy} type="submit">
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
