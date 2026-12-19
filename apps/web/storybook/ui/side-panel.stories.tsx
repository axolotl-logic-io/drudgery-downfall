import { createRef, type JSX } from "react";
import { NotificationTarget } from "@/client/shared/notification-target.tsx";
import { SidePanel } from "@/client/shared/side-panel.tsx";
import preview from "../../.storybook/preview.tsx";
import { StoryState } from "../fixtures/story-state.tsx";

const meta = preview.meta({
  title: "Shared UI/Side Panel",
  component: SidePanel,
  tags: ["autodocs"],
  parameters: { layout: "fullscreen" },
});

// A view of a side panel on one side, with its own dialog ref, so each story
// on the docs page has a panel of its own.
function panel(
  side: "left" | "right",
  wide: boolean,
): (open: boolean, change: (next: boolean) => void) => JSX.Element {
  const dialogRef = createRef<HTMLDialogElement>();
  return (open: boolean, change: (next: boolean) => void): JSX.Element => (
    <div className="relative min-h-96">
      <SidePanel
        className="side-panel-sidebar"
        dialogRef={dialogRef}
        labels={LABELS}
        onOpenChange={change}
        open={open}
        side={side}
        trigger={TRIGGER}
        wide={wide}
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
const DOCKED = panel("right", true);
const DRAWER = panel("right", false);
const LEFT_DRAWER = panel("left", false);

export const Docked = meta.story({
  render: () => <StoryState initial={true} view={DOCKED} />,
});

export const Drawer = meta.story({
  render: () => <StoryState initial={true} view={DRAWER} />,
});

export const LeftDrawer = meta.story({
  render: () => <StoryState initial={true} view={LEFT_DRAWER} />,
});

// Where a notification shows while a modal makes the rest of the page inert.
export const NotificationSpot = meta.story({
  render: () => (
    <NotificationTarget className="relative min-h-16 rounded-box border border-line border-dashed" />
  ),
});
