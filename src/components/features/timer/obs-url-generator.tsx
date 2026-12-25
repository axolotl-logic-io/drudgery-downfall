"use client";

import Link from "next/link";
import { type JSX, useLayoutEffect, useState } from "react";
import { Button } from "@/components/base/button.tsx";
import { buttonAppearance } from "@/components/base/button-appearance.ts";
import { DialogActions } from "@/components/base/dialog-actions.tsx";
import { TextAreaField } from "@/components/base/field.tsx";
import { FieldHint } from "@/components/base/field-hint.tsx";
import { FormDialog } from "@/components/base/form-dialog.tsx";
import { Icon } from "@/components/base/icon.tsx";
import { Stack } from "@/components/base/stack.tsx";
import { TIMER_STAGE_CLASSES } from "@/components/features/timer/timer-classes.ts";
import { TimerFace } from "@/components/features/timer/timer-display.tsx";
import { TIMER_COPY } from "@/copy/features/timer/timer.ts";
import type { TimerSchedule } from "@/domain/features/timer/schedule.ts";
import type { UserId } from "@/domain/shared/ids.ts";
import { useCopyUrl } from "@/hooks/features/timer/use-copy-url.ts";
import { useIsHydrated } from "@/hooks/shared/use-hydrated.ts";
import { timerPhaseAt } from "@/util/features/timer/schedule.ts";
import { obsTimerPath } from "@/util/features/timer/shared-timer-path.ts";

function ObsPreview({
  schedule,
}: {
  readonly schedule: TimerSchedule;
}): JSX.Element {
  const preview = timerPhaseAt(schedule, schedule.startMs);
  return (
    <figure className="grid min-w-0 content-start gap-2">
      <FieldHint as="figcaption">{TIMER_COPY.obsPreview}</FieldHint>
      <div
        className="flex h-timer-preview flex-col rounded-box border border-line bg-background bg-timer-preview bg-cover bg-center"
        data-timer-viewport="preview"
      >
        <div className={TIMER_STAGE_CLASSES} data-timer-stage="">
          {preview.kind !== "not-started" && (
            <TimerFace schedule={schedule} phase={preview} words={undefined} />
          )}
        </div>
      </div>
    </figure>
  );
}

// Gives the URL that shows only the account's current timer, for a browser
// source.
function ObsUrlGenerator({
  account,
  schedule,
}: {
  readonly account: UserId;
  readonly schedule: TimerSchedule | undefined;
}): JSX.Element {
  const hydrated = useIsHydrated();
  const [opened, setOpened] = useState(false);
  const path = obsTimerPath(account);
  const url = hydrated ? new URL(path, globalThis.location.origin).href : "";
  const { copy, forget } = useCopyUrl(url, TIMER_COPY.obsCopyFailed);
  useLayoutEffect((): (() => void) | undefined => {
    if (opened === false || url === "") {
      return undefined;
    }
    return forget;
  }, [opened, forget, url]);

  function close(): void {
    setOpened(false);
  }

  return (
    <FormDialog
      title={TIMER_COPY.copyObsUrl}
      closeLabel={TIMER_COPY.closeObsUrl}
      wide={true}
      trigger={
        <Button variant="row" icon="screen">
          {TIMER_COPY.copyObsUrl}
          <Icon className="ms-auto" name="chevron-right" tone="muted" />
        </Button>
      }
      open={opened}
      onOpenChange={setOpened}
    >
      <div className="grid min-w-0 gap-4 md:grid-cols-2">
        <Stack gap={3}>
          <TextAreaField
            label={TIMER_COPY.obsUrl}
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
              {TIMER_COPY.obsOpen}
            </Link>
            <Button disabled={url === ""} onClick={copy}>
              {TIMER_COPY.obsCopy}
            </Button>
          </DialogActions>
          <FieldHint>{TIMER_COPY.obsHint}</FieldHint>
        </Stack>
        {schedule !== undefined && <ObsPreview schedule={schedule} />}
      </div>
    </FormDialog>
  );
}

export { ObsUrlGenerator };
