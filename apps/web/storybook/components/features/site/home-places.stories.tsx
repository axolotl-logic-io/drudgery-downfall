import type { ComponentType, JSX } from "react";
import { HomePlaces } from "@/components/features/site/home-places.tsx";
import preview from "../../../../.storybook/preview.tsx";
import { headerFrame } from "../../../fixtures/header-frame.tsx";

// A narrow header, where the links shrink and drop their icons.
function narrowFrame(Story: ComponentType): JSX.Element {
  return (
    <div className="w-80">
      <Story />
    </div>
  );
}

// Home's header band: the links to Grimoires, the Timer, and the
// Badlands, centered.
const meta = preview.meta({
  component: HomePlaces,
  decorators: [headerFrame],
});

export const Default = meta.story({});

export const Narrow = meta.story({ decorators: [narrowFrame] });
