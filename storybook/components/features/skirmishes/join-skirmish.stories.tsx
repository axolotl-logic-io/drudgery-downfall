import preview from "#.storybook/preview.tsx";
import { pageFrame } from "#storybook/shared/page-frame.tsx";
import {
  CORRESPONDENCE_VIEW,
  LONG_NAME_VIEW,
  SKIRMISH_VIEW,
} from "#storybook/shared/skirmishes.ts";
import { stopClock } from "#storybook/shared/timer.ts";
import { JoinSkirmish } from "@/web/features/skirmishes/join-skirmish.tsx";

const meta = preview.meta({
  component: JoinSkirmish,
  decorators: [pageFrame],
  parameters: { layout: "fullscreen" },
  beforeEach: stopClock,
  args: { initial: SKIRMISH_VIEW, entry: { kind: "signed-in", needsHealing: false } },
});

export const SignedIn = meta.story({});

export const Correspondence = meta.story({ args: { initial: CORRESPONDENCE_VIEW } });

export const LongName = meta.story({ args: { initial: LONG_NAME_VIEW } });

export const SignedOut = meta.story({
  args: { entry: { kind: "signed-out", signIn: "/login" } },
});

export const WithoutHealth = meta.story({
  args: { entry: { kind: "signed-in", needsHealing: true } },
});

export const Closed = meta.story({ args: { initial: { ...SKIRMISH_VIEW, isOpen: false } } });
