import { createRef, type JSX } from "react";
import { ReorderGroup } from "@/components/base/reorder-group.tsx";
import { ReorderHandle } from "@/components/base/reorder-handle.tsx";
import { ReorderableItem } from "@/components/base/reorderable-item.tsx";
import { ReorderableList } from "@/components/base/reorderable-list.tsx";
import preview from "../../../.storybook/preview.tsx";
import {
  type Lists,
  reorderWithin,
  transferBy,
} from "../../fixtures/reorder.ts";
import { StoryState } from "../../fixtures/story-state.tsx";
import { TASK_NAMES } from "../../fixtures/tasks.ts";

const LISTS: Lists = {
  today: TASK_NAMES.slice(0, 2),
  later: TASK_NAMES.slice(2),
};

const AREAS: Readonly<
  Record<string, ReturnType<typeof createRef<HTMLElement>>>
> = { today: createRef<HTMLElement>(), later: createRef<HTMLElement>() };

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

// A group of reorderable lists, where a row can move from one list to another.
const meta = preview.meta({
  component: ReorderGroup,
  tags: ["autodocs"],
});

export const BetweenLists = meta.story({
  render: () => <StoryState initial={LISTS} view={groupedLists} />,
});
