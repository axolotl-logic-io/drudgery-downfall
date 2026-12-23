import type { StoryContext } from "@storybook/nextjs-vite";
import { expect, mocked } from "storybook/test";
import { continueSignInAction } from "@/actions/features/accounts/continue-sign-in.ts";
import { ContinueForm } from "@/components/features/accounts/continue-form.tsx";
import { LINK_PAGE_COPY } from "@/copy/features/accounts/login.ts";
import preview from "../../../../.storybook/preview.tsx";

const TIME_ZONES: readonly string[] = [
  "America/New_York",
  "America/Chicago",
  "America/Los_Angeles",
  "Europe/London",
  "UTC",
];

const meta = preview.meta({
  component: ContinueForm,
  tags: ["autodocs"],
  args: {
    token: "story-verification-token",
    destination: "/grimoires",
    timeZones: TIME_ZONES,
  },
});

export const SignIn = meta.story({
  args: {
    signup: false,
  },
});

export const SignUp = meta.story({
  args: {
    signup: true,
  },
});

export const Failed = meta.story({
  args: {
    signup: false,
  },
  beforeEach: (): void => {
    mocked(continueSignInAction).mockRejectedValueOnce(new Error("No answer"));
  },
  play: async ({
    canvas,
    userEvent,
  }: Pick<StoryContext, "canvas" | "userEvent">): Promise<void> => {
    await userEvent.click(
      canvas.getByRole("button", { name: LINK_PAGE_COPY.continue }),
    );
    await expect(await canvas.findByRole("alert")).toHaveTextContent(
      LINK_PAGE_COPY.continueFailed,
    );
  },
});
