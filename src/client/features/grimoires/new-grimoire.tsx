"use client";

import { useTranslations } from "next-intl";
import {
  type JSX,
  type SubmitEvent,
  startTransition,
  useCallback,
  useRef,
  useState,
  useTransition,
} from "react";
import { startGrimoireAction } from "@/actions/features/grimoires/grimoire-actions.ts";
import { Button } from "@/client/base/button.tsx";
import { DialogActions, DialogCancel } from "@/client/base/dialog-actions.tsx";
import { TextAreaField } from "@/client/base/field.tsx";
import { FormDialog } from "@/client/base/form-dialog.tsx";
import { Alert } from "@/client/base/form-message.tsx";
import { Stack } from "@/client/base/stack.tsx";
import { GrimoireNameField } from "@/client/features/grimoires/grimoire-name-field.tsx";
import {
  grimoireNameInput,
  refuseGrimoireName,
} from "@/client/features/grimoires/grimoire-name-input.ts";
import {
  focusStarted,
  isHandledByNext,
} from "@/client/features/passages/arrival-note.ts";
import { useActionStart } from "@/client/shared/use-notification.ts";
import type { StartGrimoireProblem } from "@/domain/features/grimoires/start-grimoire.ts";
import { MOTIVATION_MAX } from "@/shared/constants/grimoires.ts";

interface Entered {
  readonly name: string;
  readonly motivation: string;
}

const NOTHING_ENTERED: Entered = { name: "", motivation: "" };

function enteredIn(form: HTMLFormElement): Entered {
  const data = new FormData(form);
  return {
    name: String(data.get("name") ?? ""),
    motivation: String(data.get("motivation") ?? ""),
  };
}

function NewGrimoire(): JSX.Element {
  const t = useTranslations();
  const [starting, startGrimoire] = useTransition();
  const [open, setOpen] = useState(false);
  const [refusals, setRefusals] = useState(0);
  const [entered, setEntered] = useState<Entered>(NOTHING_ENTERED);
  const [problem, setProblem] = useState<StartGrimoireProblem | undefined>();
  const submissionRef = useRef<string | undefined>(undefined);
  function changeOpen(shouldOpen: boolean): void {
    submissionRef.current = undefined;
    setEntered(NOTHING_ENTERED);
    setProblem(undefined);
    setOpen(shouldOpen);
  }
  const startAction = useActionStart();
  const start = useCallback(
    (event: SubmitEvent<HTMLFormElement>): void => {
      event.preventDefault();
      const refusedName = refuseGrimoireName(t, event.currentTarget);
      if (refusedName !== undefined) {
        setProblem({ kind: "problem", text: refusedName, field: "name" });
        return;
      }
      const details = enteredIn(event.currentTarget);
      const submissionId = submissionRef.current ?? crypto.randomUUID();
      submissionRef.current = submissionId;
      setOpen(false);
      setProblem(undefined);
      startAction();
      startGrimoire(async () => {
        let refusal: StartGrimoireProblem | undefined = {
          kind: "problem",
          text: t("newGrimoire.failed"),
        };
        try {
          refusal = await focusStarted(() =>
            startGrimoireAction({ ...details, submissionId }),
          );
        } catch (error) {
          if (isHandledByNext(error)) {
            refusal = undefined;
          }
        }
        if (refusal === undefined) {
          return;
        }
        const why = refusal;
        startTransition(() => {
          setEntered(details);
          setProblem(why);
          setRefusals((count) => count + 1);
          setOpen(true);
        });
      });
    },
    [startAction, t],
  );
  return (
    <FormDialog
      key={refusals}
      title={t("newGrimoire.title")}
      description={t("newGrimoire.description")}
      closeLabel={t("newGrimoire.close")}
      open={open}
      onOpenChange={changeOpen}
      initialFocus={grimoireNameInput}
      trigger={
        <Button
          busy={starting}
          className="shrink-0"
          size="sm"
          variant="secondary"
          icon="plus"
        >
          {t("newGrimoire.open")}
        </Button>
      }
    >
      <Stack as="form" gap={4} noValidate={true} onSubmit={start}>
        <GrimoireNameField
          autoComplete="off"
          defaultValue={entered.name}
          error={problem?.field === "name" ? problem.text : undefined}
          label={t("newGrimoire.nameLabel")}
          required={true}
        />
        <TextAreaField
          defaultValue={entered.motivation}
          error={problem?.field === "motivation" ? problem.text : undefined}
          label={t("grimoireName.motivationLabel")}
          hint={t("grimoireName.motivationHint")}
          maxLength={MOTIVATION_MAX}
          name="motivation"
          rows={3}
        />
        {problem !== undefined && problem.field === undefined && (
          <Alert>
            <span>{problem.text}</span>
          </Alert>
        )}
        <DialogActions>
          <DialogCancel>{t("newGrimoire.cancel")}</DialogCancel>
          <Button type="submit">{t("newGrimoire.start")}</Button>
        </DialogActions>
      </Stack>
    </FormDialog>
  );
}

export { NewGrimoire };
