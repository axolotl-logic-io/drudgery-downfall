import type { Metadata } from "next";
import type { JSX } from "react";
import { USER_ID } from "@/domain/shared/ids.ts";
import { pageMetadata } from "@/i18n/page-metadata.ts";
import { readSharedTimer } from "@/server/features/timer/current-timer-reads.ts";
import { TIMER_MODE_PARAM } from "@/shared/constants/timer.ts";
import { isTimerFocus } from "@/shared/features/timer/timer-path.ts";
import { InvalidTimerPage } from "@/web/features/timer/invalid-timer-page.tsx";
import { SharedTimer } from "@/web/features/timer/shared-timer.tsx";

export async function generateMetadata({
  params,
}: PageProps<"/timer/user/[account]">): Promise<Metadata> {
  const { success: isAccount } = USER_ID.safeParse((await params).account);
  return pageMetadata((t) => (isAccount ? t("timer.sharedTitle") : t("timer.invalidHeading")));
}

export default async function Page({
  params,
  searchParams,
}: PageProps<"/timer/user/[account]">): Promise<JSX.Element> {
  const [address, query] = await Promise.all([params, searchParams]);
  const account = USER_ID.safeParse(address.account).data;
  const focus = isTimerFocus(query[TIMER_MODE_PARAM]);
  if (account === undefined) {
    return <InvalidTimerPage focus={focus} />;
  }
  return (
    <SharedTimer
      key={account}
      account={account}
      initial={await readSharedTimer(account)}
      focus={focus}
    />
  );
}
