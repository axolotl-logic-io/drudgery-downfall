import { ProgressArc } from "@/shared/presentation/ui/progress-arc.tsx";
import preview from "../../../../.storybook/preview.tsx";

// A ring of progress that fills clockwise from the top of an svg.
const meta = preview.meta({
  title: "Shared UI/Progress Arc",
  component: ProgressArc,
  tags: ["autodocs"],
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

export const Complete = meta.story({
  render: () => (
    <svg aria-hidden="true" className="size-24" viewBox="0 0 40 40">
      <ProgressArc
        arcClassName="stroke-primary"
        centre={20}
        fraction={1}
        radius={16}
        strokeLinecap="round"
        strokeWidth={4}
        trackClassName="stroke-line"
      />
    </svg>
  ),
});
