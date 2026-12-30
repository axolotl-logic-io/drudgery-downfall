"use client";

import { useTranslations } from "next-intl";
import { type JSX, type SubmitEvent, useRef } from "react";
import { startGrimoireAction } from "@/actions/features/grimoires/grimoire-actions.ts";
import { MOTIVATION_MAX } from "@/shared/constants/grimoires.ts";
import { Button } from "@/web/base/button.tsx";
import { DialogActions, DialogCancel } from "@/web/base/dialog-actions.tsx";
import { TextAreaField } from "@/web/base/field.tsx";
import { FormDialog } from "@/web/base/form-dialog.tsx";
import { Alert } from "@/web/base/form-message.tsx";
import { Stack } from "@/web/base/stack.tsx";
import { GrimoireNameField } from "@/web/features/grimoires/grimoire-name-field.tsx";
import {
  grimoireNameInput,
  refuseGrimoireName,
} from "@/web/features/grimoires/grimoire-name-input.ts";
import { focusStarted } from "@/web/features/passages/arrival-note.ts";
import { useFormDialog } from "@/web/shared/use-form-dialog.ts";

function NewGrimoire(): JSX.Element {
  const t = useTranslations();
  // Sending the same form again makes one grimoire, even if an answer was lost.
  const submissionRef = useRef<string | undefined>(undefined);
  const { frame, busy, problem, refuse, submitted, start } = useFormDialog(
    t("newGrimoire.failed"),
    {
      onOpen: () => {
        submissionRef.current = undefined;
      },
    },
  );
  function submit(event: SubmitEvent<HTMLFormElement>): void {
    const form = submitted(event);
    if (form === undefined) {
      return;
    }
    const refusedName = refuseGrimoireName(t, form);
    if (refusedName !== undefined) {
      refuse(refusedName, "name");
      return;
    }
    const sent = new FormData(form);
    const submissionId = submissionRef.current ?? crypto.randomUUID();
    submissionRef.current = submissionId;
    const request = {
      submissionId,
      name: String(sent.get("name") ?? ""),
      motivation: String(sent.get("motivation") ?? ""),
    };
    start(() => focusStarted(() => startGrimoireAction(request)));
  }
  return (
    <FormDialog
      title={t("newGrimoire.title")}
      description={t("newGrimoire.description")}
      closeLabel={t("newGrimoire.close")}
      {...frame}
      initialFocus={grimoireNameInput}
      trigger={
        <Button className="shrink-0" size="sm" variant="secondary" icon="plus">
          {t("newGrimoire.open")}
        </Button>
      }
    >
      <Stack as="form" gap={4} noValidate={true} onSubmit={submit}>
        <GrimoireNameField
          autoComplete="off"
          error={problem?.field === "name" ? problem.text : undefined}
          label={t("newGrimoire.nameLabel")}
          readOnly={busy}
          required={true}
        />
        <TextAreaField
          error={problem?.field === "motivation" ? problem.text : undefined}
          label={t("grimoireName.motivationLabel")}
          hint={t("grimoireName.motivationHint")}
          maxLength={MOTIVATION_MAX}
          name="motivation"
          readOnly={busy}
          rows={3}
        />
        {problem !== undefined && problem.field === undefined && (
          <Alert>
            <span>{problem.text}</span>
          </Alert>
        )}
        <DialogActions>
          <DialogCancel disabled={busy}>{t("newGrimoire.cancel")}</DialogCancel>
          <Button busy={busy} type="submit">
            {t("newGrimoire.start")}
          </Button>
        </DialogActions>
      </Stack>
    </FormDialog>
  );
}

export { NewGrimoire };
