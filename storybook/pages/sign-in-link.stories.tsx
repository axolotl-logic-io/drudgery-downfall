import preview from "#.storybook/preview.tsx";
import { signedOutPage } from "#storybook/shared/site-page.tsx";
import { SignInLinkPage } from "@/web/features/accounts/sign-in-link-page.tsx";
import { timeZoneChoices } from "@/web/features/accounts/time-zone.ts";

const meta = preview.meta({
  component: SignInLinkPage,
  decorators: [signedOutPage()],
  parameters: { layout: "fullscreen" },
  args: { token: "sign-in-token", destination: undefined, signup: undefined },
});

export const SignIn = meta.story({});

export const SignUp = meta.story({ args: { signup: { timeZones: timeZoneChoices() } } });
