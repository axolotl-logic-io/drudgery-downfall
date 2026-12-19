import { FrameCorners } from "@/shared/presentation/ui/frame-corners.tsx";
import preview from "../../../../.storybook/preview.tsx";

// The four corner ornaments that frame a box, such as a panel or a dialog.
const meta = preview.meta({
  title: "Shared UI/Frame Corners",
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
