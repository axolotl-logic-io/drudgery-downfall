import type { Route } from "next";
import Link from "next/link";
import { useTranslations } from "next-intl";
import type { JSX } from "react";
import { SIGN_IN_LINK_MINUTES } from "@/shared/constants/accounts.ts";
import { INVITATION_LINK_LIFETIME_DAYS } from "@/shared/constants/goals.ts";
import { GOALS_PATH, HOME_PATH } from "@/shared/constants/routes.ts";
import { buttonAppearance } from "@/web/base/button-appearance.ts";
import { TextLink } from "@/web/base/typography.tsx";
import { SignInPanel } from "@/web/features/accounts/sign-in-panel.tsx";

/** What an emailed link opens once it no longer works. */
function ExpiredLinkPage({
  signIn,
}: {
  /** Where to ask for another link, for someone who is signed out. */
  readonly signIn: Route | undefined;
}): JSX.Element {
  const t = useTranslations();
  return (
    <SignInPanel intro={t("linkPage.expired")}>
      <p className="text-center text-balance">
        {t.rich("linkPage.expiredNext", {
          minutes: SIGN_IN_LINK_MINUTES,
          days: INVITATION_LINK_LIFETIME_DAYS,
          goals: (chunks) => <TextLink href={GOALS_PATH}>{chunks}</TextLink>,
        })}
      </p>
      <Link href={signIn ?? HOME_PATH} {...buttonAppearance({})}>
        {signIn === undefined ? t("linkPage.openHome") : t("linkPage.signIn")}
      </Link>
    </SignInPanel>
  );
}

export { ExpiredLinkPage };
