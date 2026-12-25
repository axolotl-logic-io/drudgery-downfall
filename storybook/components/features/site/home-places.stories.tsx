import type { ComponentType, JSX } from "react";
import preview from "#.storybook/preview.tsx";
import { headerFrame } from "#storybook/shared/header-frame.tsx";
import { HomePlaces } from "@/components/features/site/home-places.tsx";

function narrowFrame(Story: ComponentType): JSX.Element {
  return (
    <div className="w-80">
      <Story />
    </div>
  );
}

const meta = preview.meta({
  component: HomePlaces,
  decorators: [headerFrame],
});

export const Default = meta.story({});

export const Narrow = meta.story({ decorators: [narrowFrame] });
