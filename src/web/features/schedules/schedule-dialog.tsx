"use client";

import { useTranslations } from "next-intl";
import { type ComponentProps, type JSX, type SubmitEvent, useState } from "react";
import type { PassageKind } from "@/domain/features/passages/passage.ts";
import type { Schedule } from "@/domain/features/schedules/schedule.ts";
import { isSameSchedule } from "@/rules/features/schedules/schedule.ts";
import { reportAsyncEventFailure } from "@/web/base/async-event.ts";
import { Button } from "@/web/base/button.tsx";
import { DialogActions, DialogCancel } from "@/web/base/dialog-actions.tsx";
import { FormDialog } from "@/web/base/form-dialog.tsx";
import { Alert } from "@/web/base/form-message.tsx";
import { ScheduleFields } from "@/web/features/schedules/schedule-fields.tsx";
import { useSavingDialog } from "@/web/shared/use-form-dialog.ts";

function ScheduleDialog({
  kind,
  name,
  schedule: saved,
  onSave,
  ...dialog
}: Pick<ComponentProps<typeof FormDialog>, "trigger"> & {
  readonly kind: PassageKind;
  readonly name: string;
  readonly schedule: Schedule;
  readonly onSave: (schedule: Schedule, refuse: (problem: string) => void) => Promise<boolean>;
}): JSX.Element {
  const t = useTranslations();
  const [schedule, setSchedule] = useState(saved);
  const { frame, busy, close, submitted, save, problem, refuse } = useSavingDialog({
    onOpen: () => {
      setSchedule(saved);
    },
  });
  function submit(event: SubmitEvent<HTMLFormElement>): void {
    if (submitted(event) === undefined) {
      return;
    }
    if (isSameSchedule(schedule, saved)) {
      close();
      return;
    }
    reportAsyncEventFailure(save(() => onSave(schedule, refuse)));
  }
  return (
    <FormDialog
      {...dialog}
      {...frame}
      title={t("schedule.edit")}
      description={name}
      closeLabel={t("schedule.close")}
    >
      <form className="grid min-w-0 gap-4" noValidate={true} onSubmit={submit}>
        <ScheduleFields kind={kind} schedule={schedule} onChange={setSchedule} disabled={busy} />
        {problem !== undefined && <Alert>{problem.text}</Alert>}
        <DialogActions>
          <DialogCancel disabled={busy}>{t("passages.cancel")}</DialogCancel>
          <Button busy={busy} type="submit">
            {t("schedule.save")}
          </Button>
        </DialogActions>
      </form>
    </FormDialog>
  );
}

export { ScheduleDialog };
