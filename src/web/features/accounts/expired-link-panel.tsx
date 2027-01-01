import type { Route } from "next";
import Link from "next/link";
import { useTranslations } from "next-intl";
import type { JSX, ReactNode } from "react";
import { HOME_PATH } from "@/shared/constants/routes.ts";
import { buttonAppearance } from "@/web/base/button-appearance.ts";
import { SignInPanel } from "@/web/features/accounts/sign-in-panel.tsx";

interface ExpiredLinkProps {
  /** Where to ask for another link, for someone who is signed out. */
  readonly signIn: Route | undefined;
}

/** What an emailed link opens once it no longer works. */
function ExpiredLinkPanel({
  intro,
  children,
  signIn,
}: ExpiredLinkProps & {
  readonly intro: string;
  /** How long such a link works, and what to do now. */
  readonly children: ReactNode;
}): JSX.Element {
  const t = useTranslations();
  return (
    <SignInPanel intro={intro}>
      <p className="text-center text-balance">{children}</p>
      <Link href={signIn ?? HOME_PATH} {...buttonAppearance({})}>
        {signIn === undefined ? t("linkPage.openHome") : t("linkPage.signIn")}
      </Link>
    </SignInPanel>
  );
}

export type { ExpiredLinkProps };
export { ExpiredLinkPanel };
