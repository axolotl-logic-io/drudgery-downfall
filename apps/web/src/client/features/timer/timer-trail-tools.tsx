"use client";

import { useRouter } from "next/navigation";
import { type JSX, type MouseEvent, useCallback } from "react";
import { SoundChoices } from "@/client/features/sounds/sound-choices.tsx";
import { useAccountTimer } from "@/client/features/timer/account-timer-context.ts";
import { PanelTimer } from "@/client/features/timer/panel-timer.tsx";
import { StreamUrlGenerator } from "@/client/features/timer/stream-url-generator.tsx";
import { TimerSidePanel } from "@/client/features/timer/timer-side-panel.tsx";
import { reportAsyncEventFailure } from "@/client/shared/async-event.ts";
import { Button } from "@/client/shared/ui/button.tsx";
import { useNotification } from "@/client/shared/ui/use-notification.ts";
import type { UserId } from "@/shared/domain/ids.ts";
import type { SoundKind } from "@/shared/domain/sounds/sound-kinds.ts";
import {
  TIMER_PREFERENCES_PARAM,
  TIMER_SETUP_PATH,
  type TimerSchedule,
} from "@/shared/domain/timer/schedule.ts";
import { TIMER_COPY } from "@/shared/presentation/copy/timer.ts";
import {
  PanelLabel,
  PanelRows,
} from "@/shared/presentation/ui/panel-section.tsx";

// Timer preferences switch the timer's sound alone; Settings has the rest.
const TIMER_SOUNDS: readonly SoundKind[] = ["timer"];

function CopyLink(): JSX.Element {
  const show = useNotification();
  const copy = useCallback(async (): Promise<void> => {
    show(undefined);
    try {
      const url = new URL(globalThis.location.href);
      url.searchParams.delete(TIMER_PREFERENCES_PARAM);
      await navigator.clipboard.writeText(url.href);
    } catch {
      show(TIMER_COPY.copyFailed, { error: true });
      return;
    }
    show(TIMER_COPY.copied);
  }, [show]);
  const copyLink = useCallback((): void => {
    reportAsyncEventFailure(copy());
  }, [copy]);
  return (
    <Button onClick={copyLink} variant="row" icon="link">
      {TIMER_COPY.copyLink}
    </Button>
  );
}

function TimerTrailTools({
  schedule,
  account,
}: {
  readonly schedule?: TimerSchedule | undefined;
  readonly account?: UserId;
}): JSX.Element {
  const timer = useAccountTimer();
  const visiting = account !== undefined && account !== timer?.account;
  const canCopy = account !== undefined || schedule !== undefined;
  const router = useRouter();
  const startNew = useCallback(
    (event: MouseEvent<HTMLButtonElement>): void => {
      event.currentTarget.closest("dialog")?.close();
      router.push(TIMER_SETUP_PATH);
    },
    [router],
  );
  return (
    <div className="ms-auto flex min-w-min items-center gap-3 self-center">
      <TimerSidePanel kind="timer">
        {!visiting && (canCopy || timer?.schedule !== undefined) && (
          <PanelRows>
            <Button variant="row" onClick={startNew} icon="plus">
              {TIMER_COPY.startNewTimer}
            </Button>
          </PanelRows>
        )}
        {(canCopy || (!visiting && timer !== undefined)) && (
          <fieldset className="m-0 mt-3 flex min-w-0 flex-col border-0 p-0">
            <PanelLabel as="legend">{TIMER_COPY.share}</PanelLabel>
            <PanelRows>
              {canCopy === true && <CopyLink />}
              {!visiting && timer !== undefined && (
                <StreamUrlGenerator
                  account={timer.account}
                  schedule={timer.schedule}
                />
              )}
            </PanelRows>
            {account !== undefined && (
              <p className="px-2 pt-1 text-muted text-sm">
                {TIMER_COPY.accountLinkHint}
              </p>
            )}
          </fieldset>
        )}
        <SoundChoices kinds={TIMER_SOUNDS} />
        {visiting === true && (
          <>
            <PanelLabel>{TIMER_COPY.ownHeading}</PanelLabel>
            <PanelTimer />
          </>
        )}
      </TimerSidePanel>
    </div>
  );
}

export { TimerTrailTools };
