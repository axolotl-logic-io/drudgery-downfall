// What signing up and signing in save, and which reads they expire.
import { describe, expect, test } from "vitest";
import { spyOnErrorLog } from "#tests/runners/vitest/server/shared/error-log-test-kit.ts";
import { emailedInvitationToken } from "#tests/runners/vitest/server/shared/grimoire-members-test-kit.ts";
import {
  tagsExpiredBy,
  tagsKeptBy,
} from "#tests/runners/vitest/server/shared/read-cache-test-kit.ts";
import {
  continueForm,
  emailedLoginToken,
} from "#tests/runners/vitest/server/shared/sign-in-link-test-kit.ts";
import { failStatements } from "#tests/runners/vitest/server/shared/statement-test-kit.ts";
import {
  accountOf,
  invite,
  ownerWithTwoGrimoires,
} from "#tests/shared/stored-members-test-kit.ts";
import { testAddress } from "#tests/shared/test-database/user-test-kit.ts";
import { continueSignInAction } from "@/actions/features/accounts/continue-sign-in-action.ts";
import { authenticateEmailedLink } from "@/server/features/accounts/authenticate-emailed-link.ts";
import { checkUserName } from "@/server/features/accounts/user-name.ts";
import { getGrimoire } from "@/server/features/grimoires/grimoire-reads.ts";
import { readCurrentTimer } from "@/server/features/timer/current-timer-reads.ts";
import { userMessage } from "@/util/shared/app-error.ts";

const SAVE_SESSION = /^insert into "sessions"/u;
const NAME = "Mabel";
const DETAILS = { name: checkUserName(NAME), timeZone: "America/Chicago" };

test("continuing from an invitation's link saves the new user's name and time zone", async () => {
  const { owner, first } = await ownerWithTwoGrimoires();
  const address = testAddress();
  const token = await emailedInvitationToken(owner, first.id, address);

  await expect(
    authenticateEmailedLink(token, DETAILS, new Date()),
  ).resolves.toMatchObject({ kind: "authenticated" });
  await expect(accountOf(address)).resolves.toMatchObject({
    ...DETAILS,
    name: NAME,
    accountState: "signed_up",
  });
});

describe("continuing from a sign-in link", () => {
  test("expires the account and the grimoires that show the user only at sign-up", async () => {
    const { owner, first, second } = await ownerWithTwoGrimoires();
    const address = testAddress();
    await invite(owner, first.id, address);
    const invited = await accountOf(address);
    const account = await tagsKeptBy(() => readCurrentTimer(invited.id));
    const shown = await tagsKeptBy(() => getGrimoire(owner.id, first.id));
    const other = await tagsKeptBy(() => getGrimoire(owner.id, second.id));
    const signUp = await tagsExpiredBy(async () =>
      authenticateEmailedLink(
        await emailedLoginToken(address),
        DETAILS,
        new Date(),
      ),
    );

    expect(signUp.isDisjointFrom(account)).toBe(false);
    expect(signUp.isDisjointFrom(shown)).toBe(false);
    expect(signUp.isDisjointFrom(other)).toBe(true);

    const token = await emailedLoginToken(address);

    await expect(
      tagsExpiredBy(() => authenticateEmailedLink(token, DETAILS, new Date())),
    ).resolves.toStrictEqual(new Set());
  });

  test("completes the sign-up even when the session can't be saved, and says so", async () => {
    const { owner, first } = await ownerWithTwoGrimoires();
    const address = testAddress();
    await invite(owner, first.id, address);
    const token = await emailedLoginToken(address);
    const log = spyOnErrorLog();
    const failing = failStatements(SAVE_SESSION);
    try {
      await expect(
        continueSignInAction(continueForm(token, NAME)),
      ).resolves.toStrictEqual({
        kind: "error",
        message: userMessage("database-unreachable"),
      });
      expect(log).toHaveBeenCalledTimes(1);
    } finally {
      failing.mockRestore();
    }

    await expect(accountOf(address)).resolves.toMatchObject({
      name: NAME,
      accountState: "signed_up",
    });
  });
});
