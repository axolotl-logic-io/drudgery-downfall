import { fn } from "storybook/test";
import preview from "#.storybook/preview.tsx";
import type { PlayContext } from "#storybook/shared/play-open.ts";
import { GOAL, POPULATED_ZOTERO } from "#storybook/shared/zotero.ts";
import { t } from "#tests/shared/site-text.ts";
import { goalPath } from "@/shared/features/goals/goal-path.ts";
import { PinnedZoteroReferences } from "@/web/features/zotero/pinned-zotero-references.tsx";

const { passage, references }: typeof POPULATED_ZOTERO = POPULATED_ZOTERO;

const meta = preview.meta({
  component: PinnedZoteroReferences,
  args: {
    passage,
    references,
    href: goalPath(GOAL, passage.id),
    onPin: fn(),
  },
});

export const Pinned = meta.story({});

export const BuriedShown = meta.story({
  play: async ({ canvas, userEvent }: PlayContext): Promise<void> => {
    await userEvent.click(
      canvas.getByRole("button", {
        name: t("goalOverview.pinned.buried", { count: 1 }),
      }),
    );
    await canvas.findByRole("button", { expanded: true });
  },
});

export const Empty = meta.story({ args: { references: [] } });
