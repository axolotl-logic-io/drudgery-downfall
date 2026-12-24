// What signing up and signing in save, and which reads they expire.
import { eq } from "drizzle-orm";
import { describe, expect, test } from "vitest";
import { emailedInvitationToken } from "#tests/runners/vitest/server/shared/grimoire-members-test-kit.ts";
import { tagsExpiredBy } from "#tests/runners/vitest/server/shared/read-cache-test-kit.ts";
import {
  accountOf,
  addInvitee,
  ownerWithTwoGrimoires,
} from "#tests/shared/stored-members-test-kit.ts";
import {
  testAddress,
  testUser,
} from "#tests/shared/test-database/user-test-kit.ts";
import { authenticateEmailedLink } from "@/server/features/accounts/authenticate-emailed-link.ts";
import { completeSignIn } from "@/server/features/accounts/sign-in-writes.ts";
import { getDb } from "@/server/shared/db/client.ts";
import { users } from "@/server/shared/db/tables/users.ts";

const DETAILS = { name: "Mabel", timeZone: "America/Chicago" };

test("continuing from an invitation's link saves the new user's name and time zone", async () => {
  const { owner, first } = await ownerWithTwoGrimoires();
  const address = testAddress();
  const token = await emailedInvitationToken(owner, first.id, address);

  await expect(
    authenticateEmailedLink(token, DETAILS, new Date()),
  ).resolves.toMatchObject({ kind: "authenticated" });
  await expect(accountOf(address)).resolves.toMatchObject({
    ...DETAILS,
    accountState: "signed_up",
  });
});

describe("completing a sign-in", () => {
  test("expires the grimoires that show the user only at sign-up", async () => {
    const { owner, first } = await ownerWithTwoGrimoires();
    const user = await testUser();
    await addInvitee(owner, first.id, user);

    await expect(
      tagsExpiredBy(() => completeSignIn(user.id, DETAILS, false)),
    ).resolves.toStrictEqual(new Set());

    const signUp = await tagsExpiredBy(() =>
      completeSignIn(user.id, DETAILS, true),
    );

    expect(signUp.has(`account:${user.id}`)).toBe(true);
    expect(signUp.has(`grimoire:${first.id}`)).toBe(true);
  });

  test("saves nothing for an account that is gone", async () => {
    const user = await testUser();
    await getDb().delete(users).where(eq(users.id, user.id));

    await expect(completeSignIn(user.id, DETAILS, true)).resolves.toBe(
      "missing",
    );
  });
});
