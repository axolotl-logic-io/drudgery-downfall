import type { ComponentType, JSX } from "react";
import { HomePlaces } from "@/server/views/home/home-places.tsx";
import preview from "../../../../.storybook/preview.tsx";

const NARROW_WIDTH_CLASS = "w-40";

// A narrow column, where the places' text drops and the links shrink.
function narrowFrame(Story: ComponentType): JSX.Element {
  return (
    <div className={NARROW_WIDTH_CLASS}>
      <Story />
    </div>
  );
}

// Home's places: the links to the Library, the Timer, and the Badlands.
const meta = preview.meta({
  title: "Views/Home/Home Places",
  component: HomePlaces,
  tags: ["autodocs"],
});

export const Default = meta.story({});

export const Narrow = meta.story({ decorators: [narrowFrame] });
