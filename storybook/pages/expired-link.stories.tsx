import preview from "#.storybook/preview.tsx";
import { signedOutPage, topSitePage } from "#storybook/shared/site-page.tsx";
import { SIGN_IN_PATH } from "@/shared/constants/routes.ts";
import { ExpiredLinkPage } from "@/web/features/accounts/expired-link-page.tsx";

const meta = preview.meta({
  component: ExpiredLinkPage,
  parameters: { layout: "fullscreen" },
  args: { signIn: SIGN_IN_PATH },
});

export const SignedOut = meta.story({ decorators: [signedOutPage()] });

export const SignedIn = meta.story({
  decorators: [topSitePage()],
  args: { signIn: undefined },
});
