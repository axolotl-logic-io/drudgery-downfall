import { FrameCorners } from "@/shared/presentation/ui/frame-corners.tsx";
import {
  CornerOrnament,
  Ornament,
} from "@/shared/presentation/ui/ornament.tsx";
import preview from "../../.storybook/preview.tsx";

const CORNERS = [
  "top-left",
  "top-right",
  "bottom-left",
  "bottom-right",
] as const;

// Some appearances draw no ornaments, so these stories show nothing in them.
const meta = preview.meta({
  title: "Shared UI/Ornaments",
  component: FrameCorners,
  tags: ["autodocs"],
});

export const FramedBox = meta.story({
  render: () => (
    <div className="relative rounded-box border border-line p-8">
      <FrameCorners />
      <p>A framed box, such as a panel or a dialog.</p>
    </div>
  ),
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
