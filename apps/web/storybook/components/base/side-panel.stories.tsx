import { createRef, type JSX } from "react";
import { SidePanel } from "@/components/base/side-panel.tsx";
import preview from "../../../.storybook/preview.tsx";
import { StoryState } from "../../fixtures/story-state.tsx";

const meta = preview.meta({
  component: SidePanel,
  tags: ["autodocs"],
  parameters: { layout: "fullscreen" },
});

// A view of a side panel on one side, with its own dialog ref, so each story
// on the docs page has a panel of its own.
function panel(
  side: "left" | "right",
  layout: "docked" | "drawer",
): (isOpen: boolean, change: (next: boolean) => void) => JSX.Element {
  const dialogRef = createRef<HTMLDialogElement>();
  return (isOpen: boolean, change: (next: boolean) => void): JSX.Element => (
    <div className="relative min-h-96">
      <SidePanel
        className="side-panel-sidebar"
        dialogRef={dialogRef}
        labels={LABELS}
        onOpenChange={change}
        open={isOpen}
        side={side}
        trigger={TRIGGER}
        wide={layout === "docked"}
      >
        <p>Notes and the timer for this grimoire.</p>
      </SidePanel>
    </div>
  );
}

const LABELS = {
  panel: "Grimoire panel",
  expand: "Open the panel",
  collapse: "Close the panel",
};
const TRIGGER = { className: "end-0" };
const DOCKED = panel("right", "docked");
const DRAWER = panel("right", "drawer");
const LEFT_DRAWER = panel("left", "drawer");

export const Docked = meta.story({
  render: () => <StoryState initial={true} view={DOCKED} />,
});

export const Drawer = meta.story({
  render: () => <StoryState initial={true} view={DRAWER} />,
});

export const LeftDrawer = meta.story({
  render: () => <StoryState initial={true} view={LEFT_DRAWER} />,
});
