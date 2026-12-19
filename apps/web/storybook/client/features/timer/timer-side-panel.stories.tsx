import type { ComponentType, JSX } from "react";
import { TimerContext } from "@/client/features/timer/account-timer-context.ts";
import { TimerSidePanel } from "@/client/features/timer/timer-side-panel.tsx";
import preview from "../../../../.storybook/preview.tsx";
import {
  startTimer,
  TRAIL_ACCOUNT,
  TRAIL_SCHEDULE,
} from "../../../fixtures/timer.ts";

function signedIn(Story: ComponentType): JSX.Element {
  return (
    <TimerContext
      value={{
        account: TRAIL_ACCOUNT,
        schedule: TRAIL_SCHEDULE,
        history: [],
        start: startTimer,
      }}
    >
      <div className="flex min-h-96">
        <Story />
      </div>
    </TimerContext>
  );
}

// The side panel that holds timer tools beside a page's content.
const meta = preview.meta({
  title: "Features/Timer/Timer Side Panel",
  component: TimerSidePanel,
  tags: ["autodocs"],
  decorators: [signedIn],
});

export const SitePanel = meta.story({
  render: () => <TimerSidePanel kind="site-timer" />,
});

export const PanelWithContent = meta.story({
  render: () => (
    <TimerSidePanel kind="timer">
      <p className="px-2 text-muted text-sm">
        The Timer page puts its own tools here.
      </p>
    </TimerSidePanel>
  ),
});
