import type { Metadata } from "next";
import { redirect } from "next/navigation";
import type { JSX } from "react";
import { TimerSetup } from "@/client/features/timer/timer-setup.tsx";
import { currentUser } from "@/server/auth/current-user.ts";
import { readSharedTimer } from "@/server/reads/timer/current-timer-reads.ts";
import { TIMER_COPY } from "@/shared/presentation/copy/timer.ts";
import { currentTimerPath } from "@/shared/presentation/timer/shared-timer.ts";
import { TimerLayout } from "@/shared/presentation/timer/timer-layout.tsx";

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
