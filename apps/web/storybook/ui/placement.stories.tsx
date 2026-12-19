import { createRef, type JSX } from "react";
import {
  ReorderableItem,
  ReorderableList,
  ReorderHandle,
  TilePlacement,
} from "@/client/shared/ui/placement.tsx";
import { ReorderGroup } from "@/client/shared/ui/reorder-group.tsx";
import preview from "../../.storybook/preview.tsx";
import {
  type Lists,
  reorderBy,
  reorderWithin,
  transferBy,
} from "../fixtures/reorder.ts";
import { StoryState } from "../fixtures/story-state.tsx";

const TASKS: readonly string[] = [
  "Draft the abstract",
  "Book the reading room",
  "Scan the 1890 ledger",
  "Email the archivist",
];

const LISTS: Lists = { today: TASKS.slice(0, 2), later: TASKS.slice(2) };

const AREAS: Readonly<
  Record<string, ReturnType<typeof createRef<HTMLElement>>>
> = { today: createRef<HTMLElement>(), later: createRef<HTMLElement>() };

function rows(
  order: readonly string[],
  change: (next: readonly string[]) => void,
): JSX.Element {
  return (
    <ReorderableList
      className="flex flex-col"
      label="Tasks"
      onMove={reorderBy(order, change)}
    >
      {order.map((text) => (
        <ReorderableItem
          className="flex items-center gap-2 border-line/35 border-b py-1"
          id={text}
          key={text}
        >
          <ReorderHandle id={text} text={text} />
          {text}
        </ReorderableItem>
      ))}
    </ReorderableList>
  );
}

function tiles(
  order: readonly string[],
  change: (next: readonly string[]) => void,
): JSX.Element {
  return (
    <ReorderableList
      className="grid grid-cols-2 gap-3"
      label="Pinned"
      layout="tiles"
      onMove={reorderBy(order, change)}
      tiles={order.map((text) => ({ id: text, label: text }))}
    >
      {order.map((text) => (
        <ReorderableItem
          className="relative rounded-box border border-line p-3"
          id={text}
          key={text}
        >
          <span className="flex items-center gap-2">
            <ReorderHandle id={text} text={text} />
            {text}
          </span>
          <TilePlacement id={text} />
        </ReorderableItem>
      ))}
    </ReorderableList>
  );
}

function groupedLists(
  lists: Lists,
  change: (next: Lists) => void,
): JSX.Element {
  const transfer = transferBy(lists, change);
  return (
    <ReorderGroup>
      <div className="grid grid-cols-2 gap-3">
        {Object.entries(lists).map(([name, listed]) => (
          <section
            aria-label={name}
            className="rounded-box border border-line p-2"
            key={name}
            ref={AREAS[name]}
          >
            <h3 className="font-heading font-semibold capitalize">{name}</h3>
            <ReorderableList
              className="flex min-h-10 flex-col"
              label={name}
              onMove={reorderWithin(lists, name, change)}
              zone={{
                key: name,
                area: AREAS[name] ?? createRef<HTMLElement>(),
                transfer,
              }}
            >
              {listed.map((text) => (
                <ReorderableItem
                  className="flex items-center gap-2"
                  id={text}
                  key={text}
                >
                  <ReorderHandle id={text} text={text} />
                  {text}
                </ReorderableItem>
              ))}
            </ReorderableList>
          </section>
        ))}
      </div>
    </ReorderGroup>
  );
}

const meta = preview.meta({
  title: "Shared UI/Placement",
  component: ReorderableList,
  tags: ["autodocs"],
  args: { label: "Tasks", className: "", children: null },
});

export const Rows = meta.story({
  render: () => <StoryState initial={TASKS} view={rows} />,
});

export const ReadOnly = meta.story({
  render: () => (
    <ReorderableList className="flex flex-col" label="Done">
      {TASKS.map((text) => (
        <ReorderableItem id={text} key={text}>
          <ReorderHandle id={text} text={text} />
          {text}
        </ReorderableItem>
      ))}
    </ReorderableList>
  ),
});

export const Tiles = meta.story({
  render: () => <StoryState initial={TASKS} view={tiles} />,
});

export const BetweenLists = meta.story({
  render: () => <StoryState initial={LISTS} view={groupedLists} />,
});
