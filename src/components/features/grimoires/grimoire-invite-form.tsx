"use client";

import { useTranslations } from "next-intl";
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
  const t = useTranslations();
  const [problem, setProblem] = useState<string | undefined>();
  const { busy, request } = useRequest(
    t("grimoireMembers.inviteFailed"),
    setProblem,
  );
  const focusNext = useNextFocus(!busy);
  const notify = useNotification();
  const emailRef = useRef<HTMLInputElement>(null);
  function submit(event: SubmitEvent<HTMLFormElement>): void {
    event.preventDefault();
    const form = event.currentTarget;
    const email = emailRef.current?.value.trim() ?? "";
    notify(undefined);
    focusNext(() => emailRef.current);
    reportAsyncEventFailure(
      request(async (): Promise<ActionResult> => {
        const result = await inviteToGrimoireAction({ grimoireId, email });
        if (result.kind === "saved") {
          notify(result.message);
        }
        return result;
      }).then((saved) => {
        if (saved && emailRef.current?.value.trim() === email) {
          form.reset();
        }
      }),
    );
  }
  const hintId = useId();
  const errorId = useId();
  const label: string = busy
    ? t("grimoireMembers.inviting")
    : t("grimoireMembers.invite");
  const describedBy = problem === undefined ? hintId : `${hintId} ${errorId}`;
  return (
    <AddBox
      aria-label={t("grimoireMembers.inviteLabel")}
      noValidate={true}
      onSubmit={submit}
    >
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
      {problem !== undefined && (
        <AddBoxError id={errorId}>{problem}</AddBoxError>
      )}
    </AddBox>
  );
}

export { InviteForm };
