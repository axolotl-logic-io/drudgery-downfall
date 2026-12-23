import type { Metadata } from "next";
import type { JSX } from "react";
import {
  parseTimerTheme,
  TIMER_THEME_PARAM,
} from "@/components/features/appearance/theme-choice.ts";
import { SharedTimer } from "@/components/features/timer/shared-timer.tsx";
import { InvalidTimer } from "@/components/features/timer/timer-display.tsx";
import { TimerLinkPage } from "@/components/features/timer/timer-link-page.tsx";
import { TIMER_MODE_PARAM } from "@/constants/features/timer/timer.ts";
import { TIMER_COPY } from "@/copy/features/timer/timer.ts";
import { USER_ID } from "@/domain/shared/ids.ts";
import { readSharedTimer } from "@/server/features/timer/current-timer-reads.ts";
import { isTimerFocus } from "@/util/features/timer/timer-path.ts";

export const metadata: Metadata = { title: TIMER_COPY.sharedTitle };

export default async function StreamTimerPage({
  params,
  searchParams,
}: PageProps<"/timer/user/[account]">): Promise<JSX.Element> {
  const account = USER_ID.safeParse((await params).account).data;
  if (account === undefined) {
    return (
      <TimerLinkPage query={await searchParams}>
        <InvalidTimer />
      </TimerLinkPage>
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
      focus={isTimerFocus(query[TIMER_MODE_PARAM])}
    />
  );
}
