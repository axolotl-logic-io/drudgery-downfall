import { fn } from "storybook/test";
import { QuickAdd } from "@/components/features/quick-add/quick-add.tsx";
import type { QuickAddGrimoires } from "@/domain/features/quick-add/quick-add.ts";
import type { ActionResult } from "@/domain/shared/action-result.ts";
import preview from "../../../../.storybook/preview.tsx";
import { playOpen } from "../../../shared/play-open.ts";
import { GRIMOIRES } from "../../../shared/quick-add.ts";

function saveQuickAdd(): Promise<{ readonly kind: "saved" }> {
  return Promise.resolve({ kind: "saved" });
}

function offer(
  grimoires: QuickAddGrimoires["grimoires"],
): Promise<ActionResult<QuickAddGrimoires>> {
  return Promise.resolve({ kind: "saved", grimoires });
}

const meta = preview.meta({
  // Without a title, Storybook drops a file name that repeats its folder's.
  title: "components/features/quick-add/quick-add",
  component: QuickAdd,
  args: {
    saveAction: fn(saveQuickAdd),
  },
  play: playOpen("dialog"),
});

export const ActiveGrimoires = meta.story({
  args: {
    loadAction: fn(() => offer(GRIMOIRES)),
  },
});

export const NoGrimoires = meta.story({
  args: {
    loadAction: fn(() => offer([])),
  },
});

export const NoPassages = meta.story({
  args: {
    loadAction: fn(() =>
      offer(GRIMOIRES.map((grimoire) => ({ ...grimoire, passages: [] }))),
    ),
  },
});
