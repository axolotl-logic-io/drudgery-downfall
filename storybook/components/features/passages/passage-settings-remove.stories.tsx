import { fn, screen } from "storybook/test";
import preview from "#.storybook/preview.tsx";
import type { PlayContext } from "#storybook/shared/play-open.ts";
import { t } from "#tests/shared/site-text.ts";
import { PassageSettingsRemove } from "@/components/features/passages/passage-settings-remove.tsx";

const meta = preview.meta({
  component: PassageSettingsRemove,
  args: {
    label: t("essay.removeEssay"),
    copy: {
      title: t("essay.removeTitle"),
      description: t("essay.removeConfirm"),
      confirm: t("essay.removeEssay"),
      cancel: t("essay.cancel"),
    },
    onConfirm: fn(),
    busy: false,
  },
});

export const Essay = meta.story({});

export const ConfirmEssay = meta.story({
  play: async ({ canvas, userEvent }: PlayContext): Promise<void> => {
    await userEvent.click(
      canvas.getByRole("button", { name: t("essay.removeEssay") }),
    );
    await screen.findByRole("alertdialog");
  },
});
