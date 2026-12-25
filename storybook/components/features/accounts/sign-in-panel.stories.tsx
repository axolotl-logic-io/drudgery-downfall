import preview from "#.storybook/preview.tsx";
import { TIME_ZONES } from "#storybook/shared/time-zones.ts";
import { t } from "#tests/shared/site-text.ts";
import { requestSignInLinkAction } from "@/actions/features/accounts/request-sign-in-link-action.ts";
import { TextLink } from "@/components/base/typography.tsx";
import { ContinueForm } from "@/components/features/accounts/continue-form.tsx";
import { LinkRequestForm } from "@/components/features/accounts/link-request-form.tsx";
import { SignInPanel } from "@/components/features/accounts/sign-in-panel.tsx";
import { SIGN_IN_PATH } from "@/constants/shared/routes.ts";

const meta = preview.meta({
  component: SignInPanel,
  parameters: {
    layout: "fullscreen",
  },
  args: {
    intro: t("login.intro"),
    children: <LinkRequestForm action={requestSignInLinkAction} />,
  },
});

export const SignIn = meta.story({});

export const SignUp = meta.story({
  args: {
    intro: t("signup.intro"),
    children: (
      <>
        <LinkRequestForm action={requestSignInLinkAction} />
        <p className="text-center text-balance text-muted">
          {t("signup.signInPrompt")}{" "}
          <TextLink className="whitespace-nowrap" href={SIGN_IN_PATH}>
            {t("signup.signInLink")}
          </TextLink>
        </p>
      </>
    ),
  },
});

export const Invitation = meta.story({
  args: {
    intro: `${t("invitationLink.intro", { invitedBy: "Ada Lovelace", grimoireName: "Autumn Seminar" })} ${t("linkPage.signupIntro")}`,
    children: (
      <ContinueForm
        token="story-invitation-token"
        destination={undefined}
        signup={{ timeZones: TIME_ZONES }}
      />
    ),
  },
});
