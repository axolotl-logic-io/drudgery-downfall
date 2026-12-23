import { fn } from "storybook/test";
import { QuickAdd } from "@/components/features/quick-add/quick-add.tsx";
import preview from "../../../../.storybook/preview.tsx";
import { GRIMOIRES } from "../../../fixtures/quick-add.ts";

function saveQuickAdd(): Promise<{ readonly kind: "saved" }> {
  return Promise.resolve({ kind: "saved" });
}

const meta = preview.meta({
  // Without a title, Storybook drops a file name that repeats its folder's.
  title: "components/features/quick-add/quick-add",
  component: QuickAdd,
  tags: ["autodocs"],
  args: {
    saveAction: fn(saveQuickAdd),
  },
});

export const ActiveGrimoires = meta.story({
  args: {
    loadAction: fn(() => Promise.resolve(GRIMOIRES)),
  },
});

export const NoGrimoires = meta.story({
  args: {
    loadAction: fn(async () => []),
  },
});

export const NoPassages = meta.story({
  args: {
    loadAction: fn(() =>
      Promise.resolve(
        GRIMOIRES.map((grimoire) => ({ ...grimoire, passages: [] })),
      ),
    ),
  },
});
