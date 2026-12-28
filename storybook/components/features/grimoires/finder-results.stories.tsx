import preview from "#.storybook/preview.tsx";
import { ENTRIES } from "#storybook/shared/grimoire-entries.ts";
import { grimoirePath } from "@/shared/features/grimoires/grimoire-path.ts";
import {
  FinderLink,
  FinderRow,
} from "@/web/features/grimoires/finder-results.tsx";
import { GrimoireMarks } from "@/web/features/grimoires/grimoire-marks.tsx";
import { GrimoireSeal } from "@/web/features/grimoires/grimoire-seal.tsx";

const meta = preview.meta({
  component: FinderRow,
});

export const Rows = meta.story({
  render: () => (
    <ul>
      {ENTRIES.map(({ grimoire, resting }) => (
        <FinderRow key={grimoire.id}>
          <GrimoireSeal grimoire={grimoire} />
          <div className="flex min-w-0 flex-wrap items-center gap-2">
            <FinderLink href={grimoirePath(grimoire.id)}>
              {grimoire.name}
            </FinderLink>
            <GrimoireMarks grimoire={grimoire} resting={resting} />
          </div>
        </FinderRow>
      ))}
    </ul>
  ),
});
