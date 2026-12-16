import type { Metadata } from "next";
import { redirect } from "next/navigation";
import type { JSX } from "react";
import { currentUser } from "@/auth/current-user.ts";
import { TimerLayout } from "@/components/timer/timer-layout.tsx";
import { TimerSetup } from "@/components/timer/timer-setup.tsx";
import { readSharedTimer } from "@/timer/current-timer-reads.ts";
import { currentTimerPath } from "@/timer/shared-timer.ts";
import { TIMER_COPY } from "@/ui/copy/timer.ts";

export const metadata: Metadata = { title: TIMER_COPY.title };

export default async function TimerPage(): Promise<JSX.Element> {
  const user = await currentUser();
  if (user !== undefined) {
    const schedule = await readSharedTimer(user.id);
    if (schedule !== null) {
      redirect(currentTimerPath(user.id, schedule));
    }
  }
  return (
    <TimerLayout>
      <TimerSetup />
    </TimerLayout>
  );
}
