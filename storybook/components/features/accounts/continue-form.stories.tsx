import { mocked } from "storybook/test";
import preview from "#.storybook/preview.tsx";
import type { PlayContext } from "#storybook/shared/play-open.ts";
import { TIME_ZONES } from "#storybook/shared/time-zones.ts";
import { t } from "#tests/shared/site-text.ts";
import { continueSignInAction } from "@/actions/features/accounts/continue-sign-in-action.ts";
import { ContinueForm } from "@/components/features/accounts/continue-form.tsx";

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
  play: async ({ canvas, userEvent }: PlayContext): Promise<void> => {
    await userEvent.click(
      canvas.getByRole("button", { name: t("linkPage.continue") }),
    );
    await canvas.findByRole("alert");
  },
});
