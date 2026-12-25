import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import type { JSX } from "react";
import { buttonAppearance } from "@/components/base/button-appearance.ts";
import { Notice } from "@/components/base/form-message.tsx";
import { ContinueForm } from "@/components/features/accounts/continue-form.tsx";
import { SignInPanel } from "@/components/features/accounts/sign-in-panel.tsx";
import { timeZoneChoices } from "@/components/features/accounts/time-zone.ts";
import { GRIMOIRES_PATH } from "@/constants/shared/routes.ts";
import { LINK_PAGE_COPY } from "@/copy/features/accounts/login.ts";
import { INVITATION_LINK_COPY } from "@/copy/features/grimoires/grimoire-members.ts";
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

export const metadata: Metadata = {
  title: LINK_PAGE_COPY.title,
};

// Opening the page signs no one in, because mail programs open links to check
// them.
export default async function SignInLinkPage({
  searchParams,
}: PageProps<"/login/link">): Promise<JSX.Element> {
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
    let intro = INVITATION_LINK_COPY.intro(
      invitation.invitedBy,
      invitation.grimoireName,
    );
    if (invitation.needsName) {
      intro = `${intro} ${INVITATION_LINK_COPY.needsName}`;
    }
    return (
      <SignInPanel intro={intro}>
        {viewer !== undefined && viewer.id !== invitation.inviteeId && (
          <Notice>
            {INVITATION_LINK_COPY.otherAccount(invitation.inviteeEmail)}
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
      <SignInPanel intro={LINK_PAGE_COPY.expired}>
        <p className="text-center text-balance">{LINK_PAGE_COPY.expiredNext}</p>
        {viewer === undefined && (
          <Link href={signInPath(destination)} {...buttonAppearance({})}>
            {LINK_PAGE_COPY.signIn}
          </Link>
        )}
        {viewer !== undefined && (
          <Link href={GRIMOIRES_PATH} {...buttonAppearance({})}>
            {LINK_PAGE_COPY.openGrimoires}
          </Link>
        )}
      </SignInPanel>
    );
  }
  let intro: string = LINK_PAGE_COPY.intro;
  if (link.needsName) {
    intro = LINK_PAGE_COPY.signupIntro;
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
