"use client";

import { useTranslations } from "next-intl";
import { type JSX, type SubmitEvent, useId, useRef, useState } from "react";
import { inviteToGrimoireAction } from "@/actions/features/grimoires/membership-actions.ts";
import type { SavedAction, ShownProblem } from "@/domain/shared/action-result.ts";
import type { GrimoireId } from "@/domain/shared/ids.ts";
import { AddBox, AddBoxError, AddBoxField, AddBoxHint, AddBoxRow } from "@/web/base/add-box.tsx";
import { Button } from "@/web/base/button.tsx";
import { useAction } from "@/web/shared/use-action.ts";
import { useNextFocus } from "@/web/shared/use-next-focus.ts";

function InviteForm({ grimoireId }: { readonly grimoireId: GrimoireId }): JSX.Element {
  const t = useTranslations();
  const [problem, setProblem] = useState<ShownProblem | undefined>();
  const { busy, start } = useAction(t("grimoireMembers.inviteFailed"), { onProblem: setProblem });
  const focusNext = useNextFocus(!busy);
  const emailRef = useRef<HTMLInputElement>(null);
  function submit(event: SubmitEvent<HTMLFormElement>): void {
    event.preventDefault();
    const form = event.currentTarget;
    const email = emailRef.current?.value.trim() ?? "";
    focusNext(() => emailRef.current);
    start(() => inviteToGrimoireAction({ grimoireId, email }), {
      onSaved: () => {
        if (emailRef.current?.value.trim() === email) {
          form.reset();
        }
      },
      notice: ({ message }: SavedAction): string | undefined => message,
    });
  }
  const hintId = useId();
  const errorId = useId();
  const label: string = busy ? t("grimoireMembers.inviting") : t("grimoireMembers.invite");
  const describedBy = problem === undefined ? hintId : `${hintId} ${errorId}`;
  return (
    <AddBox aria-label={t("grimoireMembers.inviteLabel")} noValidate={true} onSubmit={submit}>
      <AddBoxRow icon="people">
        <AddBoxField
          ref={emailRef}
          aria-label={t("grimoireMembers.emailLabel")}
          aria-describedby={describedBy}
          aria-invalid={problem !== undefined}
          placeholder={t("grimoireMembers.emailLabel")}
          name="email"
          type="email"
          autoComplete="off"
          required={true}
        />
        <Button busy={busy} type="submit">
          {label}
        </Button>
      </AddBoxRow>
      <AddBoxHint id={hintId}>{t("grimoireMembers.emailHint")}</AddBoxHint>
      {problem !== undefined && <AddBoxError id={errorId}>{problem.text}</AddBoxError>}
    </AddBox>
  );
}

export { InviteForm };
