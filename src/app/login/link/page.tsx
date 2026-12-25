import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { getTranslations } from "next-intl/server";
import type { JSX } from "react";
import { buttonAppearance } from "@/components/base/button-appearance.ts";
import { Notice } from "@/components/base/form-message.tsx";
import { ContinueForm } from "@/components/features/accounts/continue-form.tsx";
import { SignInPanel } from "@/components/features/accounts/sign-in-panel.tsx";
import { timeZoneChoices } from "@/components/features/accounts/time-zone.ts";
import { SIGN_IN_LINK_MINUTES } from "@/constants/features/accounts/accounts.ts";
import { INVITATION_LINK_LIFETIME_DAYS } from "@/constants/features/grimoires/grimoires.ts";
import { GRIMOIRES_PATH } from "@/constants/shared/routes.ts";
import { currentUser } from "@/server/features/accounts/current-user.ts";
import {
  localPath,
  signInPath,
} from "@/server/features/accounts/local-path.ts";
import { readSignInLink } from "@/server/features/accounts/sign-in-link-reads.ts";
import { readInvitationLink } from "@/server/features/grimoires/membership-reads.ts";
import { systemNow } from "@/util/shared/clock.ts";

function singleToken(token: string | string[] | undefined): string {
  if (typeof token === "string") {
    return token;
  }
  return "";
}

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations();
  return { title: t("site.pageTitle", { page: t("linkPage.title") }) };
}

// Opening the page signs no one in, because mail programs open links to check
// them.
export default async function SignInLinkPage({
  searchParams,
}: PageProps<"/login/link">): Promise<JSX.Element> {
  const t = await getTranslations();
  const { token: tokenParameter, next } = await searchParams;
  const token = singleToken(tokenParameter);
  const destination = localPath(singleToken(next));
  await connection();
  const now = systemNow();
  const [invitation, link] = await Promise.all([
    readInvitationLink(token, now),
    readSignInLink(token, now),
  ]);
  if (invitation !== undefined) {
    const viewer = await currentUser();
    let intro = t("invitationLink.intro", {
      invitedBy: invitation.invitedBy,
      grimoireName: invitation.grimoireName,
    });
    if (invitation.needsName) {
      intro = `${intro} ${t("linkPage.signupIntro")}`;
    }
    return (
      <SignInPanel intro={intro}>
        {viewer !== undefined && viewer.id !== invitation.inviteeId && (
          <Notice>
            {t("invitationLink.otherAccount", {
              email: invitation.inviteeEmail,
            })}
          </Notice>
        )}
        <ContinueForm
          token={token}
          destination={undefined}
          signup={
            invitation.needsName ? { timeZones: timeZoneChoices() } : undefined
          }
        />
      </SignInPanel>
    );
  }
  if (link === undefined) {
    const viewer = await currentUser();
    return (
      <SignInPanel intro={t("linkPage.expired")}>
        <p className="text-center text-balance">
          {t("linkPage.expiredNext", {
            minutes: SIGN_IN_LINK_MINUTES,
            days: INVITATION_LINK_LIFETIME_DAYS,
          })}
        </p>
        {viewer === undefined && (
          <Link href={signInPath(destination)} {...buttonAppearance({})}>
            {t("linkPage.signIn")}
          </Link>
        )}
        {viewer !== undefined && (
          <Link href={GRIMOIRES_PATH} {...buttonAppearance({})}>
            {t("linkPage.openGrimoires")}
          </Link>
        )}
      </SignInPanel>
    );
  }
  let intro: string = t("linkPage.intro");
  if (link.needsName) {
    intro = t("linkPage.signupIntro");
  }
  return (
    <SignInPanel intro={intro}>
      <ContinueForm
        token={token}
        destination={destination}
        signup={link.needsName ? { timeZones: timeZoneChoices() } : undefined}
      />
    </SignInPanel>
  );
}
