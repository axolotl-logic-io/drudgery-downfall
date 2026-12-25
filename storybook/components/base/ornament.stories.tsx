import type { ComponentProps } from "react";
import preview from "#.storybook/preview.tsx";
import { CornerOrnament, Ornament } from "@/components/base/ornament.tsx";

type Corner = ComponentProps<typeof CornerOrnament>["corner"];

const CORNERS: { readonly [Name in Corner]: Name } = {
  "top-left": "top-left",
  "top-right": "top-right",
  "bottom-left": "bottom-left",
  "bottom-right": "bottom-right",
};

// Ornaments are masked shapes, painted in the theme's inks.
const meta = preview.meta({
  component: Ornament,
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
      {Object.values(CORNERS).map((corner) => (
        <CornerOrnament corner={corner} key={corner} />
      ))}
    </div>
  ),
});
