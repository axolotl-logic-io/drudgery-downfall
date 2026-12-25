import type { Metadata } from "next";
import type { JSX } from "react";
import { InvalidTimer } from "@/components/features/timer/timer-display.tsx";
import { TimerLinkPage } from "@/components/features/timer/timer-link-page.tsx";
import { TIMER_COPY } from "@/copy/features/timer/timer.ts";

export const metadata: Metadata = { title: TIMER_COPY.invalidTitle };

export default async function InvalidTimerPage({
  searchParams,
}: PageProps<"/timer/[...invalid]">): Promise<JSX.Element> {
  return (
    <TimerLinkPage query={await searchParams}>
      <InvalidTimer />
    </TimerLinkPage>
  );
}
