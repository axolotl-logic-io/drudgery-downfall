import { fn } from "storybook/test";
import {
  ActionsMenu,
  MenuAction,
  MenuCheck,
  MenuHeading,
  MenuLink,
  MenuSeparator,
} from "@/components/base/actions-menu.tsx";
import preview from "../../../.storybook/preview.tsx";
import { playOpen } from "../../shared/play-open.ts";

const meta = preview.meta({
  component: ActionsMenu,
  args: {
    label: "Actions for Water the seedlings",
    children: null,
  },
});

export const RowActions = meta.story({
  render: () => (
    <ActionsMenu
      heading="Water the seedlings"
      label="Actions for Water the seedlings"
    >
      <MenuAction icon="pencil" onSelect={fn()}>
        Edit
      </MenuAction>
      <MenuAction icon="move-task" onSelect={fn()}>
        Move to another passage
      </MenuAction>
      <MenuLink href="/grimoires" icon="compass">
        Open Grimoires
      </MenuLink>
      <MenuSeparator />
      <MenuAction icon="trash" onSelect={fn()} tone="danger">
        Remove
      </MenuAction>
    </ActionsMenu>
  ),
  play: playOpen("menu"),
});

export const Checks = meta.story({
  render: () => (
    <ActionsMenu label="Show">
      <MenuHeading>Show</MenuHeading>
      <MenuCheck checked={true}>Done tasks</MenuCheck>
      <MenuCheck>Buried references</MenuCheck>
      <MenuAction disabled={true} icon="filter" onSelect={fn()}>
        Clear filters
      </MenuAction>
    </ActionsMenu>
  ),
  play: playOpen("menu"),
});

export const Disabled = meta.story({
  render: () => (
    <ActionsMenu disabled={true} label="Actions while saving">
      <MenuAction icon="pencil" onSelect={fn()}>
        Edit
      </MenuAction>
    </ActionsMenu>
  ),
});
