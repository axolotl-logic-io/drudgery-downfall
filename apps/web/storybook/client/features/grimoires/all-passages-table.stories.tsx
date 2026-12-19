import { fn } from "storybook/test";
import { AllPassagesTable } from "@/client/features/grimoires/all-passages-table.tsx";
import { Button } from "@/client/shared/ui/button.tsx";
import preview from "../../../../.storybook/preview.tsx";
import { PASSAGES, PINS, TODAY } from "../../../fixtures/grimoires.ts";

const pinPassage = fn();

// Every passage of a grimoire, in a table that pins and unpins each one.
const meta = preview.meta({
  title: "Features/Grimoires/All Passages Table",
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
      today={TODAY}
    />
  ),
});
