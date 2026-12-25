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

// The token a link gives once; a repeated or missing one reads as empty,
// which no link holds.
function singleToken(token: string | string[] | undefined): string {
  if (typeof token === "string") {
    return token;
  }
  return "";
}

export const metadata: Metadata = {
  title: LINK_PAGE_COPY.title,
};

// The page an emailed link opens: a sign-in link, a sign-up link or a grimoire
// invitation's acceptance link. Opening it signs no one in and accepts
// nothing, so a mail program that opens the link to check it gets nothing:
// for a link that works, it asks them to continue, with their name when
// continuing creates or completes their account, and with their time zone,
// which starts at the browser's own. An acceptance link names
// the grimoire and who invited them, and warns when the browser is signed in
// to another account. For a link that has expired, been used or no longer
// works, whatever kind it was, it says so, and where a pending invitation is
// found, with a way to sign in, which keeps the link's destination, or to
// Grimoires when the browser is signed in.
// It says nothing of whose link it was.
export default async function SignInLinkPage({
  searchParams,
}: PageProps<"/login/link">): Promise<JSX.Element> {
  // next is SIGN_IN_DESTINATION_PARAMETER.
  const { token: tokenParameter, next } = await searchParams;
  const token = singleToken(tokenParameter);
  const destination = localPath(singleToken(next));
  // Waits for the request before reading the clock, which Next forbids in
  // a prerender, such as a prefetch's.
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
