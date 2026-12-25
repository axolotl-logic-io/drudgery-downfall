import { eq } from "drizzle-orm";
import { describe, expect, test } from "vitest";
import { listPendingGrimoires } from "#tests/runners/vitest/server/shared/grimoire-list-test-kit.ts";
import { emailedInvitationToken } from "#tests/runners/vitest/server/shared/grimoire-members-test-kit.ts";
import {
  lockAccount,
  writeWhileHeld,
} from "#tests/runners/vitest/server/shared/lock-test-kit.ts";
import { expectRedirect } from "#tests/runners/vitest/server/shared/navigation-test-kit.ts";
import { siteHtml } from "#tests/runners/vitest/server/shared/page-html-test-kit.tsx";
import {
  forgetSessionCookie,
  signIn,
} from "#tests/runners/vitest/server/shared/session-test-kit.ts";
import {
  continueForm,
  emailedLoginToken,
} from "#tests/runners/vitest/server/shared/sign-in-link-test-kit.ts";
import { t } from "#tests/shared/site-text.ts";
import {
  accountOf,
  invite,
  ownerWithTwoGrimoires,
} from "#tests/shared/stored-members-test-kit.ts";
import {
  testAddress,
  testUser,
} from "#tests/shared/test-database/user-test-kit.ts";
import { continueSignInAction } from "@/actions/features/accounts/continue-sign-in-action.ts";
import SignInLinkPage from "@/app/login/link/page.tsx";
import { SIGN_IN_LINK_MINUTES } from "@/constants/features/accounts/accounts.ts";
import { INVITATION_LINK_LIFETIME_DAYS } from "@/constants/features/grimoires/grimoires.ts";
import { HOME_PATH } from "@/constants/shared/routes.ts";
import { currentUser } from "@/server/features/accounts/current-user.ts";
import { endEverySession } from "@/server/features/accounts/user-writes.ts";
import { getGrimoire } from "@/server/features/grimoires/grimoire-reads.ts";
import { acceptInvitationLink } from "@/server/features/grimoires/invitation-answer-writes.ts";
import { readInvitationLink } from "@/server/features/grimoires/membership-reads.ts";
import { removeFromGrimoire } from "@/server/features/grimoires/membership-writes.ts";
import { grimoireInvitations } from "@/server/shared/db/tables/grimoire-members.ts";

async function linkPageHtml(token: string): Promise<string> {
  return siteHtml(
    await SignInLinkPage({
      params: Promise.resolve({}),
      searchParams: Promise.resolve({ token }),
    }),
  );
}

describe("joining a grimoire from an emailed link", () => {
  test("an invited account names itself, completes sign-up and joins only that grimoire", async () => {
    const { owner, first, second } = await ownerWithTwoGrimoires();
    const email = testAddress();
    await invite(owner, first.id, email);
    const token = await emailedInvitationToken(owner, second.id, email);
    const invited = await accountOf(email);

    await expect(readInvitationLink(token, new Date())).resolves.toMatchObject({
      grimoireId: second.id,
      needsName: true,
    });
    await expect(
      continueSignInAction(continueForm(token)),
    ).resolves.toStrictEqual({
      kind: "invalid",
      message: "Enter your name.",
    });
    expect((await accountOf(email)).accountState).toBe("invited");
    await expect(currentUser()).resolves.toBeUndefined();

    await expectRedirect(
      () => continueSignInAction(continueForm(token, " Morgan ")),
      `/grimoires/${second.id}`,
    );

    await expect(currentUser()).resolves.toMatchObject({
      id: invited.id,
      name: "Morgan",
      accountState: "signed_up",
    });
    await expect(getGrimoire(invited.id, second.id)).resolves.toBeDefined();
    await expect(getGrimoire(invited.id, first.id)).resolves.toBeUndefined();
    await expect(listPendingGrimoires(invited.id)).resolves.toMatchObject([
      { grimoireId: first.id },
    ]);
  });

  test("an existing user joins without a name and keeps theirs", async () => {
    const { owner, first, second } = await ownerWithTwoGrimoires();
    const existing = await testUser();
    const token = await emailedInvitationToken(owner, first.id, existing.email);
    await invite(owner, second.id, existing.email);

    await expectRedirect(
      () => continueSignInAction(continueForm(token)),
      `/grimoires/${first.id}`,
    );

    await expect(currentUser()).resolves.toStrictEqual(existing);
    await expect(listPendingGrimoires(existing.id)).resolves.toMatchObject([
      { grimoireId: second.id },
    ]);
  });

  test("a link signed in as someone else signs in as the invitee", async () => {
    const { owner, first } = await ownerWithTwoGrimoires();
    const other = await testUser();
    const email = testAddress();
    const token = await emailedInvitationToken(owner, first.id, email);
    await signIn(other);

    await expectRedirect(
      () => continueSignInAction(continueForm(token, "Ash")),
      `/grimoires/${first.id}`,
    );

    expect((await currentUser())?.email).toBe(email);
    await expect(getGrimoire(other.id, first.id)).resolves.toBeUndefined();
  });

  test("a used, replaced or withdrawn link no longer works", async () => {
    const { owner, first, second } = await ownerWithTwoGrimoires();
    const user = await testUser();
    const used = await emailedInvitationToken(owner, first.id, user.email);
    await expectRedirect(
      () => continueSignInAction(continueForm(used)),
      `/grimoires/${first.id}`,
    );
    const replaced = await emailedInvitationToken(owner, second.id, user.email);
    const fresh = await emailedInvitationToken(owner, second.id, user.email);
    await removeFromGrimoire(owner.id, {
      grimoireId: second.id,
      person: user.id,
    });

    const tokens = [used, replaced, fresh];

    await expect(
      Promise.all(tokens.map((token) => readInvitationLink(token, new Date()))),
    ).resolves.toStrictEqual([undefined, undefined, undefined]);

    await Promise.all(
      tokens.map((token) =>
        expectRedirect(
          () => continueSignInAction(continueForm(token)),
          "/login/link",
        ),
      ),
    );

    await expect(getGrimoire(user.id, second.id)).resolves.toBeUndefined();
  });

  test("a link that waits while the invitation goes no longer works", async () => {
    const { owner, first } = await ownerWithTwoGrimoires();
    const user = await testUser();
    const token = await emailedInvitationToken(owner, first.id, user.email);

    await expect(
      writeWhileHeld(
        async (tx, startWrites) => {
          await lockAccount(tx, user.id);
          await startWrites();
          await tx
            .delete(grimoireInvitations)
            .where(eq(grimoireInvitations.inviteeId, user.id));
        },
        () =>
          acceptInvitationLink(token, new Date(), {
            name: { kind: "valid", name: "Morgan" },
            timeZone: "UTC",
          }),
      ),
    ).resolves.toStrictEqual([
      { status: "fulfilled", value: { kind: "missing" } },
    ]);
    await expect(getGrimoire(user.id, first.id)).resolves.toBeUndefined();
  });

  test("a link reopened after joining says it no longer works, points to Grimoires only if pending, and names nothing", async () => {
    const { owner, first } = await ownerWithTwoGrimoires();
    const user = await testUser();
    const token = await emailedInvitationToken(owner, first.id, user.email);
    await expectRedirect(
      () => continueSignInAction(continueForm(token)),
      `/grimoires/${first.id}`,
    );

    const signedIn = await linkPageHtml(token);

    expect(signedIn).toContain(t("linkPage.expired"));
    expect(signedIn).toContain(
      siteHtml(
        t("linkPage.expiredNext", {
          minutes: SIGN_IN_LINK_MINUTES,
          days: INVITATION_LINK_LIFETIME_DAYS,
        }),
      ),
    );
    expect(signedIn).toContain(
      `href="/grimoires">${t("linkPage.openGrimoires")}</a>`,
    );
    expect(signedIn).not.toContain(first.name);
    expect(signedIn).not.toContain('href="/login"');

    forgetSessionCookie();
    const signedOut = await linkPageHtml(token);

    expect(signedOut).toContain(t("linkPage.expired"));
    expect(signedOut).toContain(`href="/login">${t("linkPage.signIn")}</a>`);
    expect(signedOut).not.toContain(t("linkPage.openGrimoires"));
    expect(signedOut).not.toContain(first.name);
  });

  test("an invited account completes sign-up from an ordinary sign-in link, even one sent before the invitation", async () => {
    const { owner, first } = await ownerWithTwoGrimoires();
    const email = testAddress();
    const token = await emailedLoginToken(email);
    await invite(owner, first.id, email);
    const invited = await accountOf(email);

    await expect(
      continueSignInAction(continueForm(token)),
    ).resolves.toMatchObject({
      kind: "invalid",
    });

    await expectRedirect(
      () => continueSignInAction(continueForm(token, "Rae")),
      HOME_PATH,
    );

    await expect(currentUser()).resolves.toMatchObject({
      id: invited.id,
      name: "Rae",
      accountState: "signed_up",
    });
    await expect(listPendingGrimoires(invited.id)).resolves.toMatchObject([
      { grimoireId: first.id },
    ]);
  });
});

describe("removal and sign-out leave no stuck state", () => {
  test("signing out everywhere stops invitation links but leaves invitations pending", async () => {
    const { owner, first } = await ownerWithTwoGrimoires();
    const user = await testUser();
    const token = await emailedInvitationToken(owner, first.id, user.email);

    await endEverySession(user.id);

    await expect(
      readInvitationLink(token, new Date()),
    ).resolves.toBeUndefined();
    await expect(listPendingGrimoires(user.id)).resolves.toMatchObject([
      { grimoireId: first.id },
    ]);
  });
});
