import { fn, screen } from "storybook/test";
import preview from "#.storybook/preview.tsx";
import type { PlayContext } from "#storybook/shared/play-open.ts";
import { PassageSettingsRemove } from "@/components/features/passages/passage-settings-remove.tsx";
import { ESSAY_COPY } from "@/copy/features/essays/essay.ts";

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
