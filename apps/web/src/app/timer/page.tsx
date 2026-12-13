import type { Metadata } from "next";
import type { JSX } from "react";
import { StreamUrlGenerator } from "@/components/timer/stream-url-generator.tsx";
import { TimerPageBody } from "@/components/timer/timer-page-body.tsx";
import { TimerSetup } from "@/components/timer/timer-setup.tsx";
import { WorkspaceContent } from "@/components/ui/page-workspace.tsx";
import { TIMER_COPY } from "@/ui/copy/timer.ts";

export const metadata: Metadata = { title: TIMER_COPY.title };

// The Timer's setup, a destination of its own, apart from every quest,
// which anyone may open, signed in or not.
export default function TimerSetupPage(): JSX.Element {
  return (
    <TimerPageBody>
      <WorkspaceContent spacing="gap-8">
        <TimerSetup />
        <StreamUrlGenerator />
      </WorkspaceContent>
    </TimerPageBody>
  );
}
