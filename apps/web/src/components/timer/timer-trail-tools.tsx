"use client";

import { type JSX, useCallback } from "react";
import { reportAsyncEventFailure } from "@/components/async-event.ts";
import { PanelLink } from "@/components/site-panel.tsx";
import { SoundChoices } from "@/components/sound-choices.tsx";
import { useAccountTimer } from "@/components/timer/account-timer-context.ts";
import { StreamUrlGenerator } from "@/components/timer/stream-url-generator.tsx";
import { TimerSidePanel } from "@/components/timer/timer-side-panel.tsx";
import { Button } from "@/components/ui/button.tsx";
import { Icon } from "@/components/ui/icon.tsx";
import { PanelLabel, PanelRows } from "@/components/ui/panel-section.tsx";
import { useNotification } from "@/components/ui/use-notification.ts";
import type { SoundKind } from "@/sounds/sound-effects.ts";
import { TIMER_PATH, type TimerSchedule, timerPath } from "@/timer/schedule.ts";
import { TIMER_COPY } from "@/ui/copy/timer.ts";

// Timer preferences switch the timer's sound alone; Settings has the rest.
const TIMER_SOUNDS: readonly SoundKind[] = ["timer"];

function CopyLink({
  path,
}: {
  readonly path?: string | undefined;
}): JSX.Element {
  const show = useNotification();
  const copy = useCallback(async (): Promise<void> => {
    show(undefined);
    try {
      const url = new URL(globalThis.location.href);
      if (path !== undefined) {
        url.pathname = path;
      }
      await navigator.clipboard.writeText(url.href);
    } catch {
      show(TIMER_COPY.copyFailed, { error: true });
      return;
    }
    show(TIMER_COPY.copied);
  }, [path, show]);
  const copyLink = useCallback((): void => {
    reportAsyncEventFailure(copy());
  }, [copy]);
  return (
    <Button onClick={copyLink} variant="row">
      <Icon name="link" />
      {TIMER_COPY.copyLink}
    </Button>
  );
}

// The ways to share a schedule: its link, and a Stream URL for a streaming
// app, in a group named Share. Like Sounds beside it, the group has a
// legend, not a heading, so the panel's headings don't depend on the page's.
function ShareSchedule({
  schedule,
}: {
  readonly schedule: TimerSchedule;
}): JSX.Element {
  const current = useAccountTimer()?.schedule;
  let path: string | undefined;
  if (current !== undefined) {
    path = timerPath(current);
  }
  return (
    <fieldset className="m-0 mt-3 flex min-w-0 flex-col border-0 p-0">
      <PanelLabel as="legend">{TIMER_COPY.share}</PanelLabel>
      <PanelRows>
        <CopyLink path={path} />
        <StreamUrlGenerator initialSchedule={schedule} trigger="row" />
      </PanelRows>
      <p className="px-2 pt-1 text-muted text-sm">{TIMER_COPY.shareHint}</p>
    </fieldset>
  );
}

function TimerScheduleLabel({
  schedule,
}: {
  readonly schedule: TimerSchedule;
}): string {
  const current = useAccountTimer()?.schedule ?? schedule;
  return TIMER_COPY.scheduleName(current.workMinutes, current.breakMinutes);
}

function TimerTrailTools({
  schedule,
}: {
  readonly schedule: TimerSchedule;
}): JSX.Element {
  return (
    <div className="ms-auto flex min-w-min items-center gap-3 self-center">
      <TimerSidePanel kind="timer">
        <PanelLink href={TIMER_PATH}>{TIMER_COPY.startNewTimer}</PanelLink>
        <ShareSchedule schedule={schedule} />
        <SoundChoices kinds={TIMER_SOUNDS} />
      </TimerSidePanel>
    </div>
  );
}

export { TimerScheduleLabel, TimerTrailTools };
