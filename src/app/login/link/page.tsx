import type { Metadata } from "next";
import { connection } from "next/server";
import type { JSX } from "react";
import { pageMetadata } from "@/i18n/page-metadata.ts";
import { currentUser } from "@/server/features/accounts/current-user.ts";
import { localPath, signInPath } from "@/server/features/accounts/local-path.ts";
import { readSignInLink } from "@/server/features/accounts/sign-in-link-reads.ts";
import { readInvitationLink } from "@/server/features/goals/membership-reads.ts";
import { systemNow } from "@/shared/clock.ts";
import { INVITATION_LINK_KIND, LINK_KIND_PARAMETER } from "@/shared/constants/routes.ts";
import { ExpiredInvitationLinkPage } from "@/web/features/accounts/expired-invitation-link-page.tsx";
import { ExpiredSignInLinkPage } from "@/web/features/accounts/expired-sign-in-link-page.tsx";
import { InvitationLinkPage } from "@/web/features/accounts/invitation-link-page.tsx";
import { SignInLinkPage } from "@/web/features/accounts/sign-in-link-page.tsx";
import { timeZoneChoices } from "@/web/features/accounts/time-zone.ts";

function singleToken(token: string | string[] | undefined): string {
  if (typeof token === "string") {
    return token;
  }
  return "";
}

/** What the page asks for to finish a sign-up, if the account needs one. */
function signupOf({
  needsName,
}: {
  readonly needsName: boolean;
}): { readonly timeZones: readonly string[] } | undefined {
  return needsName ? { timeZones: timeZoneChoices() } : undefined;
}

export function generateMetadata(): Promise<Metadata> {
  return pageMetadata((t) => t("linkPage.title"));
}

// Opening the page signs no one in, because mail programs open links to check
// them.
export default async function Page({
  searchParams,
}: PageProps<"/login/link">): Promise<JSX.Element> {
  const { token: tokenParameter, next, [LINK_KIND_PARAMETER]: linkKind } = await searchParams;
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
    return (
      <InvitationLinkPage
        invitation={invitation}
        isForOtherAccount={viewer !== undefined && viewer.id !== invitation.inviteeId}
        token={token}
        signup={signupOf(invitation)}
      />
    );
  }
  if (link === undefined) {
    const viewer = await currentUser();
    const signIn = viewer === undefined ? signInPath(destination) : undefined;
    return linkKind === INVITATION_LINK_KIND ? (
      <ExpiredInvitationLinkPage signIn={signIn} />
    ) : (
      <ExpiredSignInLinkPage signIn={signIn} />
    );
  }
  return <SignInLinkPage token={token} destination={destination} signup={signupOf(link)} />;
}
