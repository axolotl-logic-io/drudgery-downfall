import type { StoryContext } from "@storybook/nextjs-vite";
import { expect, mocked } from "storybook/test";
import { signOutAction } from "@/actions/features/accounts/settings.ts";
import { SignOutButtons } from "@/components/features/accounts/sign-out-buttons.tsx";
import { ACCOUNT_COPY } from "@/copy/features/accounts/account.ts";
import preview from "../../../../.storybook/preview.tsx";

const meta = preview.meta({
  component: SignOutButtons,
  tags: ["autodocs"],
});

export const Default = meta.story({});

export const Failed = meta.story({
  beforeEach: (): void => {
    mocked(signOutAction).mockRejectedValueOnce(new Error("No answer"));
  },
  play: async ({
    canvas,
    userEvent,
  }: Pick<StoryContext, "canvas" | "userEvent">): Promise<void> => {
    await userEvent.click(
      canvas.getByRole("button", { name: ACCOUNT_COPY.signOut }),
    );
    await expect(await canvas.findByRole("alert")).toHaveTextContent(
      ACCOUNT_COPY.signOutFailed,
    );
  },
});
