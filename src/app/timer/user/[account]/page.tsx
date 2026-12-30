import type { Metadata } from "next";
import type { JSX } from "react";
import { USER_ID } from "@/domain/shared/ids.ts";
import { pageMetadata } from "@/i18n/page-metadata.ts";
import { readSharedTimer } from "@/server/features/timer/current-timer-reads.ts";
import { TIMER_MODE_PARAM } from "@/shared/constants/timer.ts";
import { isTimerFocus } from "@/shared/features/timer/timer-path.ts";
import { SharedTimer } from "@/web/features/timer/shared-timer.tsx";
import { InvalidTimer } from "@/web/features/timer/timer-display.tsx";
import { TimerLinkPage } from "@/web/features/timer/timer-link-page.tsx";

export async function generateMetadata({
  params,
}: PageProps<"/timer/user/[account]">): Promise<Metadata> {
  const { success: isAccount } = USER_ID.safeParse((await params).account);
  return pageMetadata((t) => (isAccount ? t("timer.sharedTitle") : t("timer.invalidHeading")));
}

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
  const [shared, query] = await Promise.all([readSharedTimer(account), searchParams]);
  return (
    <SharedTimer
      key={account}
      account={account}
      initial={shared}
      focus={isTimerFocus(query[TIMER_MODE_PARAM])}
    />
  );
}
