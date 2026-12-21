import { ProgressBar } from "@/shared/presentation/ui/progress-bar.tsx";
import preview from "../../../../.storybook/preview.tsx";

const meta = preview.meta({
  component: ProgressBar,
  tags: ["autodocs"],
  args: { "aria-label": "Words written", max: 2000, value: 1240 },
});

export const Bar = meta.story({});

export const ExperienceBar = meta.story({
  args: { tone: "experience" },
});
