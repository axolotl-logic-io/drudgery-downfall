"use client";

import Link from "next/link";
import { type JSX, useCallback, useLayoutEffect, useState } from "react";
import { Button } from "@/components/base/button.tsx";
import { buttonAppearance } from "@/components/base/button-appearance.ts";
import { DialogActions } from "@/components/base/dialog-actions.tsx";
import { NativeSelectField, TextAreaField } from "@/components/base/field.tsx";
import { FieldHint } from "@/components/base/field-hint.tsx";
import { FormDialog } from "@/components/base/form-dialog.tsx";
import { Icon } from "@/components/base/icon.tsx";
import { Stack } from "@/components/base/stack.tsx";
import {
  parseTimerTheme,
  TIMER_THEME_PARAM,
  themeAttributes,
} from "@/components/features/appearance/theme-choice.ts";
import { THEMES, type Theme } from "@/components/features/appearance/themes.ts";
import { TIMER_STAGE_CLASSES } from "@/components/features/timer/timer-classes.ts";
import { TimerFace } from "@/components/features/timer/timer-display.tsx";
import { THEME_COPY } from "@/copy/features/appearance/theme.ts";
import { TIMER_COPY } from "@/copy/features/timer/timer.ts";
import type { TimerSchedule } from "@/domain/features/timer/schedule.ts";
import type { UserId } from "@/domain/shared/ids.ts";
import { useThemeChoice } from "@/hooks/features/appearance/use-theme-choice.ts";
import { useCopyUrl } from "@/hooks/features/timer/use-copy-url.ts";
import { useIsHydrated } from "@/hooks/shared/use-hydrated.ts";
import { timerPhaseAt } from "@/util/features/timer/schedule.ts";
import { sharedTimerPath } from "@/util/features/timer/shared-timer-path.ts";

function ObsPreview({
  schedule,
  theme,
}: {
  readonly schedule: TimerSchedule;
  readonly theme: Theme;
}): JSX.Element {
  const preview = timerPhaseAt(schedule, schedule.startMs);
  return (
    <figure className="grid min-w-0 content-start gap-2">
      <FieldHint as="figcaption">{TIMER_COPY.obsPreview}</FieldHint>
      <div
        className="flex h-timer-preview flex-col rounded-box border border-line bg-background bg-timer-preview bg-cover bg-center"
        data-timer-viewport="preview"
        {...themeAttributes(theme)}
      >
        <div className={TIMER_STAGE_CLASSES} data-timer-stage="">
          {preview.kind !== "not-started" && (
            <TimerFace phase={preview} theme={theme} words={undefined} />
          )}
        </div>
      </div>
    </figure>
  );
}

// Shares the account's current timer with a browser source or another visitor.
function ObsUrlGenerator({
  account,
  schedule,
}: {
  readonly account: UserId;
  readonly schedule: TimerSchedule | undefined;
}): JSX.Element {
  const hydrated = useIsHydrated();
  const preference = useThemeChoice();
  const [opened, setOpened] = useState(false);
  const [selected, setSelected] = useState<Theme | undefined>(undefined);
  const theme = selected ?? preference;
  const query = { [TIMER_THEME_PARAM]: theme };
  const path = sharedTimerPath(account);
  let url = "";
  if (hydrated) {
    url = new URL(
      `${path}?${new URLSearchParams(query).toString()}`,
      globalThis.location.origin,
    ).href;
  }
  const { copy, forget } = useCopyUrl(url, TIMER_COPY.obsCopyFailed);
  useLayoutEffect((): (() => void) | undefined => {
    if (opened === false || url === "") {
      return undefined;
    }
    return forget;
  }, [opened, forget, url]);

  const changeTheme = useCallback((value: string): void => {
    setSelected(parseTimerTheme(value));
  }, []);
  const close = useCallback((): void => {
    setOpened(false);
  }, []);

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
          <NativeSelectField
            label={TIMER_COPY.obsStyle}
            onValueChange={changeTheme}
            value={theme}
            options={THEMES.map((option) => ({
              value: option,
              label: THEME_COPY.themes[option],
            }))}
          />
          <TextAreaField
            label={TIMER_COPY.obsUrl}
            readOnly={true}
            rows={3}
            value={url}
          />
          <DialogActions>
            <Link
              href={{ pathname: path, query }}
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
        {schedule !== undefined && (
          <ObsPreview schedule={schedule} theme={theme} />
        )}
      </div>
    </FormDialog>
  );
}

export { ObsUrlGenerator };
