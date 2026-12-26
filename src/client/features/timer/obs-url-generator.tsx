"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";
import { type JSX, useEffect, useState } from "react";
import { Button } from "@/client/base/button.tsx";
import { buttonAppearance } from "@/client/base/button-appearance.ts";
import { DialogActions } from "@/client/base/dialog-actions.tsx";
import { TextAreaField } from "@/client/base/field.tsx";
import { FieldHint } from "@/client/base/field-hint.tsx";
import { FormDialog } from "@/client/base/form-dialog.tsx";
import { Icon } from "@/client/base/icon.tsx";
import { Stack } from "@/client/base/stack.tsx";
import { TIMER_STAGE_CLASSES } from "@/client/features/timer/timer-classes.ts";
import { TimerFace } from "@/client/features/timer/timer-display.tsx";
import { useCopyUrl } from "@/client/features/timer/use-copy-url.ts";
import { obsTimerPath } from "@/client/shared/features/timer/shared-timer-path.ts";
import { useIsHydrated } from "@/client/shared/use-hydrated.ts";
import type { TimerSchedule } from "@/domain/features/timer/schedule.ts";
import type { UserId } from "@/domain/shared/ids.ts";
import { timerPhaseAt } from "@/shared/features/timer/schedule.ts";

function ObsPreview({
  schedule,
}: {
  readonly schedule: TimerSchedule;
}): JSX.Element {
  const t = useTranslations();
  const preview = timerPhaseAt(schedule, schedule.startMs);
  return (
    <figure className="grid min-w-0 content-start gap-2">
      <FieldHint as="figcaption">{t("timer.obsPreview")}</FieldHint>
      <div
        className="flex h-timer-preview flex-col rounded-box border border-line bg-background bg-timer-preview bg-cover bg-center"
        data-timer-viewport="preview"
      >
        <div className={TIMER_STAGE_CLASSES} data-timer-stage="">
          <TimerFace schedule={schedule} phase={preview} words={undefined} />
        </div>
      </div>
    </figure>
  );
}

function ObsUrlGenerator({
  account,
  schedule,
}: {
  readonly account: UserId;
  readonly schedule: TimerSchedule | undefined;
}): JSX.Element {
  const t = useTranslations();
  const hydrated = useIsHydrated();
  const [opened, setOpened] = useState(false);
  const path = obsTimerPath(account);
  const url = hydrated ? new URL(path, globalThis.location.origin).href : "";
  const { copy, forget } = useCopyUrl(url, t("timer.obsCopyFailed"));
  useEffect(() => forget, [forget]);

  function changeOpened(shouldOpen: boolean): void {
    setOpened(shouldOpen);
    if (!shouldOpen) {
      forget();
    }
  }
  function close(): void {
    changeOpened(false);
  }

  return (
    <FormDialog
      title={t("timer.copyObsUrl")}
      closeLabel={t("timer.closeObsUrl")}
      width="wide"
      trigger={
        <Button variant="row" icon="screen">
          {t("timer.copyObsUrl")}
          <Icon className="ms-auto" name="chevron-right" tone="muted" />
        </Button>
      }
      open={opened}
      onOpenChange={changeOpened}
    >
      <div className="grid min-w-0 gap-4 md:grid-cols-2">
        <Stack gap={3}>
          <TextAreaField
            label={t("timer.obsUrl")}
            readOnly={true}
            rows={3}
            value={url}
          />
          <DialogActions>
            <Link
              href={path}
              onNavigate={close}
              {...buttonAppearance({ variant: "secondary" })}
            >
              {t("timer.obsOpen")}
            </Link>
            <Button disabled={url === ""} onClick={copy}>
              {t("timer.obsCopy")}
            </Button>
          </DialogActions>
          <FieldHint>{t("timer.obsHint")}</FieldHint>
        </Stack>
        {schedule !== undefined && <ObsPreview schedule={schedule} />}
      </div>
    </FormDialog>
  );
}

export { ObsUrlGenerator };
