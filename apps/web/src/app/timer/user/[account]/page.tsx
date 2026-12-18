import type { Metadata } from "next";
import type { JSX } from "react";
import { SharedTimer } from "@/client/features/timer/shared-timer.tsx";
import { InvalidTimer } from "@/client/features/timer/timer-display.tsx";
import { readSharedTimer } from "@/server/reads/timer/current-timer-reads.ts";
import { parseUserId } from "@/shared/domain/ids.ts";
import {
  TIMER_MODE_PARAM,
  TIMER_ONLY_VALUE,
} from "@/shared/domain/timer/schedule.ts";
import { TIMER_COPY } from "@/shared/presentation/copy/timer.ts";
import {
  parseTimerTheme,
  TIMER_THEME_PARAM,
} from "@/shared/presentation/themes/theme-choice.ts";
import { TimerLayout } from "@/shared/presentation/timer/timer-layout.tsx";

export const metadata: Metadata = { title: TIMER_COPY.sharedTitle };

export default async function StreamTimerPage({
  params,
  searchParams,
}: PageProps<"/timer/user/[account]">): Promise<JSX.Element> {
  const account = parseUserId((await params).account);
  if (account === undefined) {
    return (
      <TimerLayout>
        <InvalidTimer />
      </TimerLayout>
    );
  }
  const [schedule, query] = await Promise.all([
    readSharedTimer(account),
    searchParams,
  ]);
  return (
    <SharedTimer
      key={account}
      account={account}
      initial={schedule}
      theme={parseTimerTheme(query[TIMER_THEME_PARAM])}
      focus={query[TIMER_MODE_PARAM] === TIMER_ONLY_VALUE}
    />
  );
}
