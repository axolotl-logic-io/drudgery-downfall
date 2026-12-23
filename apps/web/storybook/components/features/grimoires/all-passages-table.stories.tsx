import { fn } from "storybook/test";
import { Button } from "@/components/base/button.tsx";
import { AllPassagesTable } from "@/components/features/grimoires/all-passages-table.tsx";
import preview from "../../../../.storybook/preview.tsx";
import { PASSAGES, PINS } from "../../../fixtures/grimoires.ts";

const pinPassage = fn();

// Every passage of a grimoire, in a table that pins and unpins each one.
const meta = preview.meta({
  component: AllPassagesTable,
  tags: ["autodocs"],
});

export const AllPassages = meta.story({
  render: () => (
    <AllPassagesTable
      newPassage={<Button variant="secondary">New passage</Button>}
      onPin={pinPassage}
      passages={PASSAGES}
      pins={PINS.map(({ id }) => id)}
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
