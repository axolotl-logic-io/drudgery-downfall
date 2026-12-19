import { fn } from "storybook/test";
import { PinTable } from "@/client/shared/ui/pin-table.tsx";
import preview from "../../../../.storybook/preview.tsx";
import { PIN_ROWS } from "../../../fixtures/pins.ts";

const TASKS_ID = "tasks";
const TABLE_HEADING = "pin-table-heading";
const PINNED: ReadonlySet<string> = new Set([TASKS_ID]);
const onPin = fn();

// A table of everything a page can pin, with a pin button on each row.
const meta = preview.meta({
  title: "Shared UI/Pin Table",
  component: PinTable,
  tags: ["autodocs"],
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
        rows={PIN_ROWS}
      />
    </div>
  ),
});
