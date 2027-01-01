import preview from "#.storybook/preview.tsx";
import { signedOutPage } from "#storybook/shared/site-page.tsx";
import { SignUpPage } from "@/web/features/accounts/sign-up-page.tsx";

const meta = preview.meta({
  component: SignUpPage,
  decorators: [signedOutPage()],
  parameters: { layout: "fullscreen" },
});

export const Default = meta.story({});
