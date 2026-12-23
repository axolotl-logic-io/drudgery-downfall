import type { StoryContext } from "@storybook/nextjs-vite";
import { expect, mocked } from "storybook/test";
import { connectZoteroAction } from "@/actions/features/zotero/zotero-setup-actions.ts";
import { ReconnectForm } from "@/components/features/zotero/reconnect-form.tsx";
import { ZOTERO_COPY } from "@/copy/features/zotero/zotero.ts";
import preview from "../../../../.storybook/preview.tsx";
import { POPULATED_ZOTERO, QUEST_ID } from "../../../fixtures/zotero.ts";

// The button that sends a passage's owner to Zotero to connect again.
const meta = preview.meta({
  component: ReconnectForm,
  tags: ["autodocs"],
  args: {
    questId: QUEST_ID,
    section: POPULATED_ZOTERO.list.id,
    write: false,
    label: ZOTERO_COPY.setup.connect,
  },
});

export const Connect = meta.story({});

export const ConnectWithWrite = meta.story({
  args: { write: true, label: ZOTERO_COPY.setup.connectWithWrite },
});

export const Failed = meta.story({
  beforeEach: (): void => {
    mocked(connectZoteroAction).mockRejectedValueOnce(new Error("No answer"));
  },
  play: async ({
    canvas,
    userEvent,
  }: Pick<StoryContext, "canvas" | "userEvent">): Promise<void> => {
    await userEvent.click(
      canvas.getByRole("button", { name: ZOTERO_COPY.setup.connect }),
    );
    await expect(await canvas.findByRole("alert")).toHaveTextContent(
      ZOTERO_COPY.setup.connectFailed,
    );
  },
});
