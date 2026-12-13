import type { Metadata } from "next";
import type { JSX } from "react";
import { SharedTimerPage } from "@/components/timer/shared-timer-page.tsx";
import { InvalidTimer } from "@/components/timer/timer-display.tsx";
import { parseUserId } from "@/ids.ts";
import { parseTimerTheme, TIMER_THEME_PARAM } from "@/themes/theme-choice.ts";
import { readSharedTimer } from "@/timer/current-timer-reads.ts";
import { TIMER_COPY } from "@/ui/copy/timer.ts";

export const metadata: Metadata = { title: TIMER_COPY.sharedTitle };

export default async function TimerPage({
  params,
  searchParams,
}: PageProps<"/timer/user/[account]">): Promise<JSX.Element> {
  const account = parseUserId((await params).account);
  if (account === undefined) {
    return <InvalidTimer />;
  }
  const [schedule, query] = await Promise.all([
    readSharedTimer(account),
    searchParams,
  ]);
  return (
    <SharedTimerPage
      key={account}
      account={account}
      initial={schedule}
      theme={parseTimerTheme(query[TIMER_THEME_PARAM])}
    />
  );
}
