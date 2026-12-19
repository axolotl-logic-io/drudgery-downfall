import {
  CornerOrnament,
  Ornament,
} from "@/shared/presentation/ui/ornament.tsx";
import preview from "../../../../.storybook/preview.tsx";

const CORNERS = [
  "top-left",
  "top-right",
  "bottom-left",
  "bottom-right",
] as const;

// Ornaments are masked shapes. Some appearances draw none, so these stories
// show nothing in them.
const meta = preview.meta({
  title: "Shared UI/Ornament",
  component: Ornament,
  tags: ["autodocs"],
});

export const Emblem = meta.story({
  render: () => <Ornament kind="emblem" />,
});

export const Divider = meta.story({
  render: () => (
    <div className="flex justify-center">
      <Ornament kind="divider" />
    </div>
  ),
});

export const Corners = meta.story({
  render: () => (
    <div className="relative h-32 rounded-box border border-line">
      {CORNERS.map((corner) => (
        <CornerOrnament corner={corner} key={corner} />
      ))}
    </div>
  ),
});
