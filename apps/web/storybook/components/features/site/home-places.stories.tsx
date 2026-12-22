import type { ComponentType, JSX } from "react";
import { HomePlaces } from "@/components/features/site/home-places.tsx";
import preview from "../../../../.storybook/preview.tsx";

// A header's frame, so the band takes the header's full width.
function headerFrame(Story: ComponentType): JSX.Element {
  return (
    <header className="flex w-full min-w-0">
      <Story />
    </header>
  );
}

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
  tags: ["autodocs"],
  decorators: [headerFrame],
});

export const Default = meta.story({});

export const Narrow = meta.story({ decorators: [narrowFrame] });
