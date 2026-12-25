import { mocked } from "storybook/test";
import preview from "#.storybook/preview.tsx";
import type { PlayContext } from "#storybook/shared/play-open.ts";
import { t } from "#tests/shared/site-text.ts";
import { setNameAction } from "@/actions/features/accounts/settings-actions.ts";
import { NameForm } from "@/components/features/accounts/name-form.tsx";

const meta = preview.meta({
  component: NameForm,
});

export const NamedAccount = meta.story({
  args: {
    name: "Maren Ashford",
  },
});

export const UnnamedAccount = meta.story({
  args: {
    name: undefined,
  },
});

export const Failed = meta.story({
  args: {
    name: undefined,
  },
  beforeEach: (): void => {
    mocked(setNameAction).mockRejectedValueOnce(new Error("No answer"));
  },
  play: async ({ canvas, userEvent }: PlayContext): Promise<void> => {
    await userEvent.type(
      canvas.getByRole("textbox", { name: t("account.nameLabel") }),
      "Maren Ashford",
    );
    await userEvent.click(
      canvas.getByRole("button", { name: t("account.saveName") }),
    );
    await canvas.findByRole("alert");
  },
});
