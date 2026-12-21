import { fn } from "storybook/test";
import {
  AllGrimoiresTable,
  GrimoireMarks,
} from "@/client/features/grimoires/all-grimoires-table.tsx";
import type { GrimoireId } from "@/shared/domain/ids.ts";
import preview from "../../../../.storybook/preview.tsx";
import { ENTRIES } from "../../../fixtures/grimoire-entries.ts";
import { THESIS_ID } from "../../../fixtures/passages.ts";

const ROWS_HEADING = "all-grimoires-heading";
const pinGrimoire = fn();

const PINNED_GRIMOIRES: ReadonlySet<GrimoireId> = new Set([THESIS_ID]);

// The table of every grimoire on the Grimoires page, with a row for each grimoire.
const meta = preview.meta({
  component: AllGrimoiresTable,
  tags: ["autodocs"],
});

export const Rows = meta.story({
  render: () => (
    <div>
      <h2 id={ROWS_HEADING}>Every grimoire</h2>
      <AllGrimoiresTable
        entries={ENTRIES}
        headingId={ROWS_HEADING}
        onPin={pinGrimoire}
        pinned={PINNED_GRIMOIRES}
      />
    </div>
  ),
});

export const Marks = meta.story({
  render: () => (
    <ul className="flex flex-col gap-2">
      {ENTRIES.map((entry) => (
        <li className="flex items-center gap-2" key={entry.quest.id}>
          <GrimoireMarks entry={entry} />
          {entry.quest.name}
        </li>
      ))}
    </ul>
  ),
});
