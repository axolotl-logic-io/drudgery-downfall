import { fn, screen } from "storybook/test";
import preview from "#.storybook/preview.tsx";
import type { PlayContext } from "#storybook/shared/play-open.ts";
import { PassageSettingsRemove } from "@/components/features/passages/passage-settings-remove.tsx";
import { ESSAY_COPY } from "@/copy/features/essays/essay.ts";
import { ZOTERO_COPY } from "@/copy/features/zotero/zotero.ts";

const ZOTERO: typeof ZOTERO_COPY.settings = ZOTERO_COPY.settings;
const ZOTERO_REMOVAL = {
  label: ZOTERO.remove,
  copy: ZOTERO.removeConfirm,
} as const;

// The settings that remove an essay or a Zotero List. A passage of tasks or
// tallies has none.
const meta = preview.meta({
  component: PassageSettingsRemove,
  args: {
    label: ESSAY_COPY.removeEssay,
    copy: {
      title: ESSAY_COPY.removeTitle,
      description: ESSAY_COPY.removeConfirm,
      confirm: ESSAY_COPY.removeEssay,
      cancel: ESSAY_COPY.cancel,
    },
    onConfirm: fn(),
    busy: false,
  },
});

export const Essay = meta.story({});

export const ConfirmEssay = meta.story({
  play: async ({ canvas, userEvent }: PlayContext): Promise<void> => {
    await userEvent.click(
      canvas.getByRole("button", { name: ESSAY_COPY.removeEssay }),
    );
    await screen.findByRole("alertdialog");
  },
});

export const ZoteroList = meta.story({ args: ZOTERO_REMOVAL });

export const ConfirmZoteroList = meta.story({
  args: ZOTERO_REMOVAL,
  play: async ({ canvas, userEvent }: PlayContext): Promise<void> => {
    await userEvent.click(canvas.getByRole("button", { name: ZOTERO.remove }));
    await screen.findByRole("alertdialog");
  },
});
