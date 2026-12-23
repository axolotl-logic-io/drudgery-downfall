import type { StoryContext } from "@storybook/nextjs-vite";
import { expect, mocked } from "storybook/test";
import { setNameAction } from "@/actions/features/accounts/profile.ts";
import { NameForm } from "@/components/features/accounts/name-form.tsx";
import { ACCOUNT_COPY } from "@/copy/features/accounts/account.ts";
import { PASSAGES_COPY } from "@/copy/features/passages/passages.ts";
import preview from "../../../../.storybook/preview.tsx";

const meta = preview.meta({
  component: NameForm,
  tags: ["autodocs"],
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
  play: async ({
    canvas,
    userEvent,
  }: Pick<StoryContext, "canvas" | "userEvent">): Promise<void> => {
    await userEvent.type(
      canvas.getByRole("textbox", { name: ACCOUNT_COPY.nameLabel }),
      "Maren Ashford",
    );
    await userEvent.click(
      canvas.getByRole("button", { name: ACCOUNT_COPY.saveName }),
    );
    await expect(await canvas.findByRole("alert")).toHaveTextContent(
      PASSAGES_COPY.saveFailed,
    );
  },
});
