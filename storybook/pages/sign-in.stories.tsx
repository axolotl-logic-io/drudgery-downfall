import preview from "#.storybook/preview.tsx";
import { signedOutPage } from "#storybook/shared/site-page.tsx";
import { SignInPage } from "@/web/features/accounts/sign-in-page.tsx";

const meta = preview.meta({
  component: SignInPage,
  decorators: [signedOutPage()],
  parameters: { layout: "fullscreen" },
  args: { zoteroOutcome: undefined },
});

export const Default = meta.story({});

export const SignedOutDuringZoteroSetup = meta.story({ args: { zoteroOutcome: "signed-out" } });
