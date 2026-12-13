"use client";

import Link from "next/link";
import {
  type JSX,
  useCallback,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { reportAsyncEventFailure } from "@/components/async-event.ts";
import { FormDialog } from "@/components/form-dialog.tsx";
import { useAccountTimer } from "@/components/timer/account-timer-context.ts";
import { TIMER_STAGE_CLASSES } from "@/components/timer/timer-classes.ts";
import { TimerFace } from "@/components/timer/timer-display.tsx";
import { useTimerDurationFields } from "@/components/timer/use-timer-duration-fields.tsx";
import { Button } from "@/components/ui/button.tsx";
import { DialogActions } from "@/components/ui/dialog-actions.tsx";
import { SelectField, TextAreaField } from "@/components/ui/field.tsx";
import { FieldHint } from "@/components/ui/field-hint.tsx";
import { Alert } from "@/components/ui/form-message.tsx";
import { Icon } from "@/components/ui/icon.tsx";
import { useNotification } from "@/components/ui/use-notification.ts";
import { useHydrated } from "@/components/use-hydrated.ts";
import {
  parseTimerTheme,
  TIMER_THEME_PARAM,
  themeAttributes,
} from "@/themes/theme-choice.ts";
import { THEME_MODES, type ThemeMode } from "@/themes/themes.ts";
import { useThemeChoice } from "@/themes/use-theme-choice.ts";
import {
  GLOBAL_START_MS,
  TIMER_MODE_PARAM,
  TIMER_ONLY_VALUE,
  type TimerSchedule,
  timerPath,
  timerPhaseAt,
} from "@/timer/schedule.ts";
import { THEME_COPY } from "@/ui/copy/theme.ts";
import { TIMER_COPY } from "@/ui/copy/timer.ts";

// What opens the generator: a button of its own, or a row in a group of
// panel rows (.panel-rows).
type StreamUrlTrigger = "button" | "row";

function StreamPreview({
  schedule,
  theme,
}: {
  readonly schedule: TimerSchedule;
  readonly theme: Parameters<typeof themeAttributes>[0];
}): JSX.Element {
  const preview = timerPhaseAt(schedule, schedule.startMs);
  return (
    <figure className="grid min-w-0 content-start gap-2">
      <FieldHint as="figcaption">{TIMER_COPY.streamPreview}</FieldHint>
      <div
        className="timer-viewport-container flex h-timer-preview flex-col rounded-box border border-line bg-background bg-center bg-cover bg-timer-preview"
        data-timer-viewport="preview"
        {...themeAttributes(theme)}
      >
        <div className={TIMER_STAGE_CLASSES}>
          {preview.kind !== "not-started" && (
            <TimerFace phase={preview} words={undefined} />
          )}
        </div>
      </div>
    </figure>
  );
}

// Makes a Focus URL for a streaming app's browser source, in a dialog that
// its trigger opens.
function StreamUrlGenerator({
  initialSchedule,
  trigger = "button",
}: {
  readonly initialSchedule?: TimerSchedule | undefined;
  readonly trigger?: StreamUrlTrigger;
} = {}): JSX.Element {
  const hydrated = useHydrated();
  const preference = useThemeChoice();
  const [opened, setOpened] = useState(false);
  const [selectedMode, setSelectedMode] = useState<ThemeMode | undefined>(
    undefined,
  );
  const show = useNotification();
  const copyAttemptRef = useRef(0);
  const mode = selectedMode ?? preference.mode;
  const initial = useAccountTimer()?.schedule ?? initialSchedule;
  const { durations, defaults, fields } = useTimerDurationFields(initial);
  const schedule = {
    ...(durations ?? defaults),
    startMs: initial?.startMs ?? GLOBAL_START_MS,
  };
  const query = {
    [TIMER_MODE_PARAM]: TIMER_ONLY_VALUE,
    [TIMER_THEME_PARAM]: mode,
  };
  const path = timerPath(schedule);
  let url = "";
  if (hydrated && durations !== undefined) {
    url = new URL(
      `${path}?${new URLSearchParams(query).toString()}`,
      globalThis.location.origin,
    ).href;
  }
  useLayoutEffect(() => {
    if (opened === false || url === "") {
      return;
    }
    return (): void => {
      copyAttemptRef.current += 1;
      show(undefined);
    };
  }, [opened, show, url]);
  const copy = useCallback(async (): Promise<void> => {
    const attempt = copyAttemptRef.current + 1;
    copyAttemptRef.current = attempt;
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      if (copyAttemptRef.current === attempt) {
        show(TIMER_COPY.streamCopyFailed, { error: true });
      }
      return;
    }
    if (copyAttemptRef.current === attempt) {
      show(TIMER_COPY.copied);
    }
  }, [show, url]);
  const copyUrl = useCallback((): void => {
    reportAsyncEventFailure(copy());
  }, [copy]);

  const changeMode = useCallback((value: string): void => {
    setSelectedMode(parseTimerTheme(value));
  }, []);
  const close = useCallback((): void => {
    setOpened(false);
  }, []);

  let opener = (
    <Button className="self-start" variant="secondary">
      {TIMER_COPY.makeStreamUrl}
    </Button>
  );
  if (trigger === "row") {
    opener = (
      <Button variant="row">
        <Icon name="screen" />
        {TIMER_COPY.makeStreamUrl}
        <Icon className="ms-auto text-muted" name="chevron-right" />
      </Button>
    );
  }
  return (
    <FormDialog
      title={TIMER_COPY.makeStreamUrl}
      closeLabel={TIMER_COPY.closeStreamUrl}
      wide={true}
      trigger={opener}
      open={opened}
      onOpenChange={setOpened}
    >
      <div className="grid min-w-0 gap-5 md:grid-cols-2">
        <div className="flex min-w-0 flex-col gap-3">
          <div className="grid grid-cols-2 gap-3">{fields}</div>
          {durations === undefined && (
            <Alert boxed={false}>{TIMER_COPY.streamInvalid}</Alert>
          )}
          <SelectField
            label={TIMER_COPY.streamTheme}
            onValueChange={changeMode}
            value={mode}
            options={THEME_MODES.map((option) => ({
              value: option,
              label: THEME_COPY.modes[option],
            }))}
          />
          <TextAreaField
            label={TIMER_COPY.streamUrl}
            readOnly={true}
            rows={3}
            value={url}
          />
          <DialogActions>
            {durations !== undefined && (
              <Button asChild={true} variant="secondary">
                <Link href={{ pathname: path, query }} onNavigate={close}>
                  {TIMER_COPY.streamOpen}
                </Link>
              </Button>
            )}
            <Button disabled={url === ""} onClick={copyUrl}>
              {TIMER_COPY.streamCopy}
            </Button>
          </DialogActions>
          <FieldHint>{TIMER_COPY.streamHint}</FieldHint>
        </div>
        <StreamPreview schedule={schedule} theme={{ ...preference, mode }} />
      </div>
    </FormDialog>
  );
}

export { StreamUrlGenerator };
