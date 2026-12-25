"use client";

import { useTranslations } from "next-intl";
import { type JSX, useState } from "react";
import { Notice } from "@/components/base/form-message.tsx";
import { TimerDisplay } from "@/components/features/timer/timer-display.tsx";
import { TimerLayout } from "@/components/features/timer/timer-layout.tsx";
import type { SharedSchedule } from "@/domain/features/timer/current-timer.ts";
import type { UserId } from "@/domain/shared/ids.ts";
import { useAccountTimer } from "@/hooks/features/timer/use-account-timer.ts";
import {
  SHARED_SYNC_INTERVAL_MS,
  useTimerSync,
} from "@/hooks/features/timer/use-timer-sync.ts";

function SharedTimer({
  account,
  initial,
  focus = false,
}: {
  readonly account: UserId;
  readonly initial: SharedSchedule;
  readonly focus?: boolean;
}): JSX.Element {
  const t = useTranslations();
  const current = useAccountTimer();
  const isOwnTimer = current?.account === account;
  const [received, setReceived] = useState(initial);
  function receive(update: SharedSchedule): void {
    setReceived((previous) =>
      previous.revision > update.revision ? previous : update,
    );
  }
  // OBS opens the focus page and may be signed in, but it rarely gets focus.
  const isPolling = focus || !isOwnTimer;
  useTimerSync(
    isPolling ? account : undefined,
    isOwnTimer ? current.follow : receive,
    SHARED_SYNC_INTERVAL_MS,
  );
  const shared = received.revision >= initial.revision ? received : initial;
  const schedule = isOwnTimer ? (current.schedule ?? null) : shared.schedule;
  return (
    <TimerLayout running={schedule !== null} focus={focus}>
      {schedule === null && <Notice>{t("timer.sharedWaiting")}</Notice>}
      {schedule !== null && (
        <TimerDisplay schedule={schedule} shared={!isOwnTimer} />
      )}
    </TimerLayout>
  );
}

export { SharedTimer };
