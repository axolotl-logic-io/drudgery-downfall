import { SharedTimer } from "@/client/features/timer/shared-timer.tsx";
import preview from "../../../../.storybook/preview.tsx";
import {
  SHARED_TIMER_ACCOUNT,
  SHARED_TIMER_SCHEDULE,
} from "../../../fixtures/timer.ts";

// Another account's timer, as a stream link shows it. It polls that
// account's timer for changes.
const meta = preview.meta({
  title: "Features/Timer/Shared Timer",
  component: SharedTimer,
  tags: ["autodocs"],
  args: {
    account: SHARED_TIMER_ACCOUNT,
    initial: SHARED_TIMER_SCHEDULE,
    theme: undefined,
  },
});

export const Running = meta.story({});

export const Waiting = meta.story({ args: { initial: null } });

export const Focused = meta.story({ args: { focus: true } });
