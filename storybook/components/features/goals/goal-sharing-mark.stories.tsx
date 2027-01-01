import preview from "#.storybook/preview.tsx";
import { GoalSharingMark } from "@/web/features/goals/goal-sharing-mark.tsx";

const meta = preview.meta({
  component: GoalSharingMark,
  args: { sharing: { kind: "shared" } },
});

export const Shared = meta.story({});

export const Joined = meta.story({
  args: { sharing: { kind: "joined", owner: "Robin" } },
});
