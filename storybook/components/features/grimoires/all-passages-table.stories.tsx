import { fn } from "storybook/test";
import preview from "#.storybook/preview.tsx";
import { PASSAGE_PINS, PASSAGES } from "#storybook/shared/grimoires.ts";
import { Button } from "@/components/base/button.tsx";
import { AllPassagesTable } from "@/components/features/grimoires/all-passages-table.tsx";

const pinPassage = fn();

// Every passage of a grimoire, in a table that pins and unpins each one.
const meta = preview.meta({
  component: AllPassagesTable,
});

export const AllPassages = meta.story({
  render: () => (
    <AllPassagesTable
      newPassage={<Button variant="secondary">New passage</Button>}
      onPin={pinPassage}
      passages={PASSAGES}
      pins={PASSAGE_PINS.map(({ id }) => id)}
    />
  ),
});

export const NoPassages = meta.story({
  render: () => (
    <AllPassagesTable
      newPassage={<Button variant="secondary">New passage</Button>}
      onPin={pinPassage}
      passages={[]}
      pins={[]}
    />
  ),
});
