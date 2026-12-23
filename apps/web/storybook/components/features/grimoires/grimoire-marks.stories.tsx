import { GrimoireMarks } from "@/components/features/grimoires/grimoire-marks.tsx";
import preview from "../../../../.storybook/preview.tsx";
import { ENTRIES } from "../../../fixtures/grimoire-entries.ts";

// The marks beside a grimoire's name: sharing, resting and deleted.
const meta = preview.meta({
  component: GrimoireMarks,
  tags: ["autodocs"],
});

export const Marks = meta.story({
  render: () => (
    <ul className="flex flex-col gap-2">
      {ENTRIES.map(({ quest, resting }) => (
        <li className="flex items-center gap-2" key={quest.id}>
          <GrimoireMarks quest={quest} resting={resting} />
          {quest.name}
        </li>
      ))}
    </ul>
  ),
});
