import { fn } from "storybook/test";
import { Icon } from "@/components/base/icon.tsx";
import {
  FolioPin,
  PinnedCard,
} from "@/components/features/pins/pinned-card.tsx";
import preview from "../../../../.storybook/preview.tsx";

const TASKS_ID = "tasks";
const NOTES_ID = "notes";
const onPin = fn();

const meta = preview.meta({
  component: PinnedCard,
  tags: ["autodocs"],
  args: {
    id: "tasks",
    name: "Tasks",
    place: "story",
    onPin: fn(),
    href: "/grimoires",
    heading: "h3",
    leading: <Icon name="list-task" tone="primary" />,
    details: <span className="text-sm text-muted">4 tasks</span>,
    children: <p className="px-3 pb-2">Tighten the opening argument.</p>,
  },
});

export const Card = meta.story({});

export const PinButtons = meta.story({
  render: () => (
    <div className="flex gap-2">
      <FolioPin
        id={TASKS_ID}
        name="Tasks"
        onPin={onPin}
        pinned={true}
        place="story"
      />
      <FolioPin
        id={NOTES_ID}
        name="Field Notes"
        onPin={onPin}
        pinned={false}
        place="story"
      />
    </div>
  ),
});
