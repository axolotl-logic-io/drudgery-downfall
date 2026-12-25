import preview from "#.storybook/preview.tsx";
import { ENTRIES } from "#storybook/shared/grimoire-entries.ts";
import {
  FinderLink,
  FinderRow,
} from "@/components/features/grimoires/finder-results.tsx";
import { GrimoireMarks } from "@/components/features/grimoires/grimoire-marks.tsx";
import { GrimoireSeal } from "@/components/features/grimoires/grimoire-seal.tsx";
import { grimoirePath } from "@/util/features/grimoires/grimoire-path.ts";

// The rows of the grimoires that a search finds. GrimoireMarks draws each
// FinderTag.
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
