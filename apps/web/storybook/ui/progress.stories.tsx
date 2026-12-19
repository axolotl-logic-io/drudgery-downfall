import { ProgressArc } from "@/shared/presentation/ui/progress-arc.tsx";
import { ProgressBar } from "@/shared/presentation/ui/progress-bar.tsx";
import preview from "../../.storybook/preview.tsx";

const meta = preview.meta({
  title: "Shared UI/Progress",
  component: ProgressBar,
  tags: ["autodocs"],
  args: { "aria-label": "Words written", max: 2000, value: 1240 },
});

export const Bar = meta.story({});

export const ExperienceBar = meta.story({
  args: { tone: "experience" },
});

export const Arc = meta.story({
  render: () => (
    <svg aria-hidden="true" className="size-24" viewBox="0 0 40 40">
      <ProgressArc
        arcClassName="stroke-primary"
        centre={20}
        fraction={0.62}
        radius={16}
        strokeLinecap="round"
        strokeWidth={4}
        trackClassName="stroke-line"
      />
    </svg>
  ),
});
