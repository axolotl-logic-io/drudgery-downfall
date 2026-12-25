import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import type { JSX } from "react";
import { SharedTimer } from "@/components/features/timer/shared-timer.tsx";
import { InvalidTimer } from "@/components/features/timer/timer-display.tsx";
import { TimerLinkPage } from "@/components/features/timer/timer-link-page.tsx";
import { TIMER_MODE_PARAM } from "@/constants/features/timer/timer.ts";
import { USER_ID } from "@/domain/shared/ids.ts";
import { readSharedTimer } from "@/server/features/timer/current-timer-reads.ts";
import { isTimerFocus } from "@/util/features/timer/timer-path.ts";

export async function generateMetadata({
  params,
}: PageProps<"/timer/user/[account]">): Promise<Metadata> {
  const t = await getTranslations();
  const { success: isAccount } = USER_ID.safeParse((await params).account);
  return {
    title: isAccount
      ? t("site.pageTitle", { page: t("timer.sharedTitle") })
      : t("site.pageTitle", { page: t("timer.invalidHeading") }),
  };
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
  const [shared, query] = await Promise.all([
    readSharedTimer(account),
    searchParams,
  ]);
  return (
    <SharedTimer
      key={account}
      account={account}
      initial={shared}
      focus={isTimerFocus(query[TIMER_MODE_PARAM])}
    />
  );
}
