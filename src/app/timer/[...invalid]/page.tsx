import type { Metadata } from "next";
import type { JSX } from "react";
import { pageMetadata } from "@/i18n/page-metadata.ts";
import { InvalidTimer } from "@/web/features/timer/timer-display.tsx";
import { TimerLinkPage } from "@/web/features/timer/timer-link-page.tsx";

export function generateMetadata(): Promise<Metadata> {
  return pageMetadata((t) => t("timer.invalidHeading"));
}

export default async function InvalidTimerPage({
  searchParams,
}: PageProps<"/timer/[...invalid]">): Promise<JSX.Element> {
  return (
    <TimerLinkPage query={await searchParams}>
      <InvalidTimer />
    </TimerLinkPage>
  );
}
