import { expect, mocked } from "storybook/test";
import preview from "#.storybook/preview.tsx";
import type { PlayContext } from "#storybook/shared/play-open.ts";
import { t } from "#tests/shared/site-text.ts";
import { signOutAction } from "@/actions/features/accounts/settings-actions.ts";
import { SignOutButtons } from "@/components/features/accounts/sign-out-buttons.tsx";

const meta = preview.meta({
  component: SignOutButtons,
});

export const Default = meta.story({});

export const Failed = meta.story({
  beforeEach: (): void => {
    mocked(signOutAction).mockRejectedValueOnce(new Error("No answer"));
  },
  play: async ({ canvas, userEvent }: PlayContext): Promise<void> => {
    await userEvent.click(
      canvas.getByRole("button", { name: t("account.signOut") }),
    );
    await expect(await canvas.findByRole("alert")).toHaveTextContent(
      t("account.signOutFailed"),
    );
  },
});
