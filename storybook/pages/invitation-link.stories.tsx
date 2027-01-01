import preview from "#.storybook/preview.tsx";
import { signedOutPage, topSitePage } from "#storybook/shared/site-page.tsx";
import { InvitationLinkPage } from "@/web/features/accounts/invitation-link-page.tsx";
import { timeZoneChoices } from "@/web/features/accounts/time-zone.ts";

const meta = preview.meta({
  component: InvitationLinkPage,
  parameters: { layout: "fullscreen" },
  args: {
    invitation: {
      invitedBy: "Ada Lovelace",
      goalName: "Autumn Colloquium",
      inviteeEmail: "mary@example.com",
    },
    isForOtherAccount: false,
    token: "invitation-token",
    signup: undefined,
  },
});

export const SignIn = meta.story({ decorators: [signedOutPage()] });

export const SignUp = meta.story({
  decorators: [signedOutPage()],
  args: { signup: { timeZones: timeZoneChoices() } },
});

export const ForOtherAccount = meta.story({
  decorators: [topSitePage()],
  args: { isForOtherAccount: true },
});
