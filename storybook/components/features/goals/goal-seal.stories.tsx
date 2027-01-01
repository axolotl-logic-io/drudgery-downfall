import preview from "#.storybook/preview.tsx";
import { GoalSeal } from "@/web/features/goals/goal-seal.tsx";

const meta = preview.meta({
  component: GoalSeal,
});

export const Seals = meta.story({
  render: () => (
    <div className="flex gap-3">
      <GoalSeal goal={{ name: "Life" }} />
      <GoalSeal goal={{ name: "Thesis" }} />
      <GoalSeal goal={{ name: "🦊 Fox den" }} />
      <GoalSeal goal={{ name: "Autumn Seminar" }} resting={true} />
    </div>
  ),
});
