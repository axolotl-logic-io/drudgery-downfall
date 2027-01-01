import preview from "#.storybook/preview.tsx";
import { signedOutPage, sitePage } from "#storybook/shared/site-page.tsx";
import { SIGN_IN_PATH } from "@/shared/constants/routes.ts";
import { ExpiredInvitationLinkPage } from "@/web/features/accounts/expired-invitation-link-page.tsx";

const meta = preview.meta({
  component: ExpiredInvitationLinkPage,
  parameters: { layout: "fullscreen" },
  args: { signIn: SIGN_IN_PATH },
});

export const SignedOut = meta.story({ decorators: [signedOutPage()] });

export const SignedIn = meta.story({
  decorators: [sitePage()],
  args: { signIn: undefined },
});
