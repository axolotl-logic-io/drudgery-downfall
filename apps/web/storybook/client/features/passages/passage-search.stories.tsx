import type { JSX } from "react";
import { fn } from "storybook/test";
import {
  PassageSearch,
  PassageSearchResults,
} from "@/client/features/passages/passage-search.tsx";
import type { Spell } from "@/shared/contracts/passages/spell.ts";
import preview from "../../../../.storybook/preview.tsx";
import {
  COMING_DATE,
  DATE_SPELLS,
  DEADLINES,
  entryWith,
  OPEN_TASK,
  TASK_SPELLS,
  TASKS,
  TODAY,
} from "../../../fixtures/passages.ts";

const setPastOpen = fn();

// Draws a group of spells as the passage page would, as a plain list.
function group(items: readonly Spell[], label: string): JSX.Element | null {
  if (items.length === 0) {
    return null;
  }
  return (
    <section aria-label={label}>
      <ul className="flex flex-col gap-1">
        {items.map((item) => (
          <li key={item.id}>{item.text}</li>
        ))}
      </ul>
    </section>
  );
}

const meta = preview.meta({
  title: "Features/Passages/Passage Search",
  component: PassageSearch,
  tags: ["autodocs"],
  args: {
    type: "task",
    name: TASKS.name,
    entries: TASK_SPELLS,
    found: TASK_SPELLS,
    entry: entryWith(""),
    search: "",
    addInDialog: undefined,
    cadence: undefined,
    setCadence: fn(),
    busy: false,
  },
});

export const Empty = meta.story({});

export const Searching = meta.story({
  args: {
    entry: entryWith("argument"),
    search: "argument",
    found: [OPEN_TASK],
  },
});

export const NoMatches = meta.story({
  args: { entry: entryWith("ledger"), search: "ledger", found: [] },
});

export const Refused = meta.story({
  args: {
    entry: entryWith(OPEN_TASK.text, "This passage already has that task."),
  },
});

export const WeeklyCadence = meta.story({ args: { cadence: "weekly" } });

export const AddsInDialog = meta.story({
  args: {
    type: "date",
    name: DEADLINES.name,
    entries: DATE_SPELLS,
    found: DATE_SPELLS,
    addInDialog: fn(),
  },
});

export const Results = meta.story({
  render: () => (
    <PassageSearchResults
      found={TASK_SPELLS}
      fresh={undefined}
      group={group}
      name={TASKS.name}
      pastOpen={false}
      search=""
      setPastOpen={setPastOpen}
      today={TODAY}
      type="task"
    />
  ),
});

export const DateResults = meta.story({
  render: () => (
    <PassageSearchResults
      found={DATE_SPELLS}
      fresh={{ text: COMING_DATE.text, day: "2026-04-15" }}
      group={group}
      name={DEADLINES.name}
      pastOpen={true}
      search=""
      setPastOpen={setPastOpen}
      today={TODAY}
      type="date"
    />
  ),
});

export const NoResults = meta.story({
  render: () => (
    <PassageSearchResults
      found={[]}
      fresh={undefined}
      group={group}
      name={TASKS.name}
      pastOpen={false}
      search="ledger"
      setPastOpen={setPastOpen}
      today={TODAY}
      type="task"
    />
  ),
});
