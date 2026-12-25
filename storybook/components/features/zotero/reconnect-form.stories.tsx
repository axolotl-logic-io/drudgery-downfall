import { mocked } from "storybook/test";
import preview from "#.storybook/preview.tsx";
import type { PlayContext } from "#storybook/shared/play-open.ts";
import { GRIMOIRE, POPULATED_ZOTERO } from "#storybook/shared/zotero.ts";
import { t } from "#tests/shared/site-text.ts";
import { connectZoteroAction } from "@/actions/features/zotero/zotero-setup-actions.ts";
import { ReconnectForm } from "@/components/features/zotero/reconnect-form.tsx";

const meta = preview.meta({
  component: ReconnectForm,
  args: {
    grimoireId: GRIMOIRE,
    section: POPULATED_ZOTERO.passage.id,
    label: t("zotero.setup.connect"),
  },
});

export const Connect = meta.story({});

export const Failed = meta.story({
  beforeEach: (): void => {
    mocked(connectZoteroAction).mockRejectedValueOnce(new Error("No answer"));
  },
  play: async ({ canvas, userEvent }: PlayContext): Promise<void> => {
    await userEvent.click(
      canvas.getByRole("button", { name: t("zotero.setup.connect") }),
    );
    await canvas.findByRole("alert");
  },
});
