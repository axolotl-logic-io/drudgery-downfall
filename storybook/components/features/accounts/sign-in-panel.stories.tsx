import preview from "#.storybook/preview.tsx";
import { TIME_ZONES } from "#storybook/shared/time-zones.ts";
import { requestSignInLinkAction } from "@/actions/features/accounts/request-sign-in-link-action.ts";
import { TextLink } from "@/components/base/typography.tsx";
import { ContinueForm } from "@/components/features/accounts/continue-form.tsx";
import { LinkRequestForm } from "@/components/features/accounts/link-request-form.tsx";
import { SignInPanel } from "@/components/features/accounts/sign-in-panel.tsx";
import { SIGN_IN_PATH } from "@/constants/shared/routes.ts";
import { LOGIN_COPY } from "@/copy/features/accounts/login.ts";
import { SIGNUP_COPY } from "@/copy/features/accounts/signup.ts";
import { INVITATION_LINK_COPY } from "@/copy/features/grimoires/grimoire-members.ts";

// The frame of the signed-out pages: the sign-in page, the sign-up page, and
// the page a sign-in link opens. It holds the site name, the page's intro,
// and the page's form.
const meta = preview.meta({
  component: SignInPanel,
  parameters: {
    layout: "fullscreen",
  },
  args: {
    intro: LOGIN_COPY.intro,
    children: <LinkRequestForm action={requestSignInLinkAction} />,
  },
});

export const SignIn = meta.story({});

export const SignUp = meta.story({
  args: {
    intro: SIGNUP_COPY.intro,
    children: (
      <>
        <LinkRequestForm action={requestSignInLinkAction} />
        <p className="text-center text-balance text-muted">
          {SIGNUP_COPY.signInPrompt}{" "}
          <TextLink className="whitespace-nowrap" href={SIGN_IN_PATH}>
            {SIGNUP_COPY.signInLink}
          </TextLink>
        </p>
      </>
    ),
  },
});

// The longest intro: an invitation for someone without an account.
export const Invitation = meta.story({
  args: {
    intro: `${INVITATION_LINK_COPY.intro("Ada Lovelace", "Autumn Seminar")} ${INVITATION_LINK_COPY.needsName}`,
    children: (
      <ContinueForm
        token="story-invitation-token"
        destination={undefined}
        signup={{ timeZones: TIME_ZONES }}
      />
    ),
  },
});
