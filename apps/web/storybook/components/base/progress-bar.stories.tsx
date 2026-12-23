import { ProgressBar } from "@/components/base/progress-bar.tsx";
import preview from "../../../.storybook/preview.tsx";

const meta = preview.meta({
  component: ProgressBar,
  tags: ["autodocs"],
  args: { "aria-label": "Words written", max: 2000, value: 1240 },
});

export const Bar = meta.story({});

export const ExperienceBar = meta.story({
  args: { tone: "experience" },
});

export const Reached = meta.story({
  args: { tone: "reached", value: 2000 },
});
