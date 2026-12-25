import type { StoryContext } from "@storybook/nextjs-vite";
import { mocked } from "storybook/test";
import preview from "#.storybook/preview.tsx";
import { continueSignInAction } from "@/actions/features/accounts/continue-sign-in-action.ts";
import { ContinueForm } from "@/components/features/accounts/continue-form.tsx";
import { LINK_PAGE_COPY } from "@/copy/features/accounts/login.ts";

const TIME_ZONES: readonly string[] = [
  "America/New_York",
  "America/Chicago",
  "America/Los_Angeles",
  "Europe/London",
  "UTC",
];

const meta = preview.meta({
  component: ContinueForm,
  args: {
    token: "story-verification-token",
    destination: "/grimoires",
  },
});

export const SignIn = meta.story();

export const SignUp = meta.story({
  args: {
    signup: { timeZones: TIME_ZONES },
  },
});

export const Failed = meta.story({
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
    await canvas.findByRole("alert");
  },
});
