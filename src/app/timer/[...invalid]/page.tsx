import type { Metadata } from "next";
import type { JSX } from "react";
import { pageMetadata } from "@/i18n/page-metadata.ts";
import { TIMER_MODE_PARAM } from "@/shared/constants/timer.ts";
import { isTimerFocus } from "@/shared/features/timer/timer-path.ts";
import { InvalidTimerPage } from "@/web/features/timer/invalid-timer-page.tsx";

export function generateMetadata(): Promise<Metadata> {
  return pageMetadata((t) => t("timer.invalidHeading"));
}

export default async function Page({
  searchParams,
}: PageProps<"/timer/[...invalid]">): Promise<JSX.Element> {
  const query = await searchParams;
  return <InvalidTimerPage focus={isTimerFocus(query[TIMER_MODE_PARAM])} />;
}
