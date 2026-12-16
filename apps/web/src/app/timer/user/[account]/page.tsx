import type { Metadata } from "next";
import type { JSX } from "react";
import { SharedTimer } from "@/components/timer/shared-timer.tsx";
import { InvalidTimer } from "@/components/timer/timer-display.tsx";
import { TimerLayout } from "@/components/timer/timer-layout.tsx";
import { parseUserId } from "@/ids.ts";
import { parseTimerTheme, TIMER_THEME_PARAM } from "@/themes/theme-choice.ts";
import { readSharedTimer } from "@/timer/current-timer-reads.ts";
import { TIMER_MODE_PARAM, TIMER_ONLY_VALUE } from "@/timer/schedule.ts";
import { TIMER_COPY } from "@/ui/copy/timer.ts";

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
