import type { ComponentProps, JSX } from "react";
import { fn } from "storybook/test";
import { PinTable } from "@/client/shared/ui/pin-table.tsx";
import {
  FolioPin,
  PinnedCard,
  PinnedPassageCard,
} from "@/client/shared/ui/pinned-card.tsx";
import { PinnedTiles } from "@/client/shared/ui/pinned-tiles.tsx";
import { PASSAGE_ID } from "@/shared/domain/passages/passage.ts";
import { Icon } from "@/shared/presentation/ui/icon.tsx";
import preview from "../../.storybook/preview.tsx";
import { reorderBy } from "../fixtures/reorder.ts";
import { StoryState } from "../fixtures/story-state.tsx";

const ROWS: ComponentProps<typeof PinTable<string>>["rows"] = [
  {
    id: "tasks",
    name: "Tasks",
    icon: "list-task",
    type: "Tasks",
    href: "/library",
    shows: "Open tasks",
    size: "4 tasks",
  },
  {
    id: "notes",
    name: "Field Notes",
    icon: "list-quick-note",
    type: "Notes",
    size: "8 notes",
  },
  {
    id: "dates",
    name: "Deadlines",
    icon: "list-date",
    type: "Dates",
    href: "/library",
    size: "2 dates",
  },
];

const TASKS_ID = "tasks";
const NOTES_ID = "notes";
const TABLE_HEADING = "pin-table-heading";
const PINNED: ReadonlySet<string> = new Set([TASKS_ID]);
const ORDER: readonly string[] = ROWS.map(({ id }) => id);
const onPin = fn();

function tiles(
  order: readonly string[],
  change: (next: readonly string[]) => void,
): JSX.Element {
  return (
    <PinnedTiles
      label="Pinned"
      onMove={reorderBy(order, change)}
      tiles={ROWS.filter(({ id }) => order.includes(id))
        .toSorted((one, two) => order.indexOf(one.id) - order.indexOf(two.id))
        .map((row) => ({
          id: row.id,
          label: row.name,
          paired: false,
          card: (
            <PinnedCard
              heading="h3"
              id={row.id}
              leading={<Icon className="text-primary" name={row.icon} />}
              name={row.name}
              onPin={onPin}
              place="story"
            >
              <p className="px-3 pb-2">{row.size}</p>
            </PinnedCard>
          ),
        }))}
    />
  );
}

const meta = preview.meta({
  title: "Shared UI/Pins",
  component: PinnedCard,
  tags: ["autodocs"],
  args: {
    id: "tasks",
    name: "Tasks",
    place: "story",
    onPin: fn(),
    href: "/library",
    heading: "h3",
    leading: <Icon className="text-primary" name="list-task" />,
    details: <span className="text-muted text-sm">4 tasks</span>,
    children: <p className="px-3 pb-2">Tighten the opening argument.</p>,
  },
});

export const Card = meta.story({});

export const PassageCard = meta.story({
  render: () => (
    <PinnedPassageCard
      href="/library"
      list={{
        id: PASSAGE_ID.parse("00000000-0000-4000-8000-000000000901"),
        name: "Field Notes",
        type: "quick-note",
        position: 0,
        version: 1,
      }}
      onPin={onPin}
      size="8 notes"
    >
      <p className="px-3 pb-2">The pressed ferns came from two collectors.</p>
    </PinnedPassageCard>
  ),
});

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

export const Table = meta.story({
  render: () => (
    <div className="@container">
      <h2 id={TABLE_HEADING}>Everything</h2>
      <PinTable<string>
        labelledBy={TABLE_HEADING}
        onPin={onPin}
        pinned={PINNED}
        place="story"
        rows={ROWS}
      />
    </div>
  ),
});

export const Tiles = meta.story({
  render: () => <StoryState initial={ORDER} view={tiles} />,
});
