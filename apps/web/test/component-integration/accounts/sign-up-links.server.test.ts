import { eq, inArray } from "drizzle-orm";
import { afterEach, describe, expect, test } from "vitest";
import { continueSignInAction } from "@/actions/features/accounts/continue-sign-in.ts";
import { USER_NAME_MAX_LENGTH } from "@/constants/features/accounts/accounts.ts";
import { LINK_PAGE_COPY } from "@/copy/features/accounts/login.ts";
import type { UserId } from "@/domain/shared/ids.ts";
import { authenticateEmailedLink } from "@/server/features/accounts/authenticate-emailed-link.ts";
import { readSignInLink } from "@/server/features/accounts/sign-in-link-reads.ts";
import { requestSignInLink } from "@/server/features/accounts/sign-in-links.ts";
import type { SignUpDetails } from "@/server/features/accounts/sign-in-writes.ts";
import { endEverySession } from "@/server/features/accounts/users-writes.ts";
import { LIFE_NAME } from "@/server/features/grimoires/grimoire-writes.ts";
import { getDb } from "@/server/shared/db/client.ts";
import { users } from "@/server/shared/db/tables/users.ts";
import { emailsTo } from "../../support/email/outbox-files.ts";
import { listGrimoires } from "../../support/grimoires/grimoire-list-test-kit.ts";
import { requireTestCondition } from "../../support/test-condition.ts";
import { endRateLimitWindowsFor } from "../../support/test-database/rate-limit-test-kit.ts";
import {
  findUserByEmail,
  testUser,
} from "../../support/test-database/user-test-kit.ts";
import { afterTasksDone } from "../test-database/after-test-kit.ts";
import { testClientAddress } from "../test-database/client-address.ts";
import {
  continueSignIn,
  emailedLoginToken,
  emailLinkToken,
  emailSentTo,
} from "../test-database/sign-in-link-test-kit.ts";

const TOKEN_LENGTH = 43;
const MABEL = { name: "Mabel", timeZone: "UTC" };
const addresses: string[] = [];

function newAddress(): string {
  const email = `signup-${crypto.randomUUID()}@example.test`;
  addresses.push(email);
  return email;
}

// The names of the user's Lives.
async function livesOf(user: UserId): Promise<string[]> {
  const quests = await listGrimoires(user);
  return quests.filter(({ life }) => life).map(({ name }) => name);
}

async function request(email: string): Promise<string> {
  const address = email.trim().toLowerCase();
  const message = await emailSentTo(address, () =>
    requestSignInLink({
      email,
      requestHeaders: new Headers({
        "x-forwarded-for": testClientAddress(address),
      }),
    }),
  );
  return emailLinkToken(message);
}

// Continues from the link with details, as the link page's form does, and
// answers what came of it.
async function confirm(
  token: string,
  details: SignUpDetails = MABEL,
): Promise<"invalid" | "needs-name" | "authenticated"> {
  return (await authenticateEmailedLink(token, details, new Date())).kind;
}

describe("sign up links", () => {
  afterEach(async () => {
    await afterTasksDone();
    const made = addresses.splice(0);
    if (made.length > 0) {
      await getDb().delete(users).where(inArray(users.email, made));
      await Promise.all(
        made.map((address) =>
          Promise.all([
            endRateLimitWindowsFor({ address }),
            endRateLimitWindowsFor({ clientKey: testClientAddress(address) }),
          ]),
        ),
      );
    }
  });

  test("public verification creates one ordinary account only after confirmation", async () => {
    const email = newAddress();
    const token = await request(` ${email.toUpperCase()} `);

    await expect(findUserByEmail(email)).resolves.toBeUndefined();
    await expect(readSignInLink(token, new Date())).resolves.toStrictEqual({
      needsName: true,
    });
    await expect(findUserByEmail(email)).resolves.toBeUndefined();

    await continueSignIn(token);
    const user = await findUserByEmail(email);

    expect(user?.role).toBe("user");
    expect(user?.name).toBe("Mabel");
    expect(user?.accountState).toBe("signed_up");
    await expect(confirm(token)).resolves.toBe("invalid");
  });

  test("each requested link works once, and the first does not stop the second", async () => {
    const email = newAddress();
    const first = await request(email);
    const second = await request(email);

    await expect(confirm(first)).resolves.toBe("authenticated");
    await expect(confirm(first)).resolves.toBe("invalid");
    await expect(readSignInLink(second, new Date())).resolves.toStrictEqual({
      needsName: false,
    });
    await expect(confirm(second)).resolves.toBe("authenticated");
  });

  test.each(["", "malformed", "a".repeat(TOKEN_LENGTH)])(
    "invalid or unknown verification %s creates nothing",
    async (token) => {
      await expect(readSignInLink(token, new Date())).resolves.toBeUndefined();
      await expect(confirm(token)).resolves.toBe("invalid");
    },
  );

  test("concurrent confirmations consume verification once", async () => {
    const email = newAddress();
    const token = await request(email);
    const confirmed = await Promise.all([confirm(token), confirm(token)]);

    expect(confirmed.toSorted((a, b) => a.localeCompare(b))).toStrictEqual([
      "authenticated",
      "invalid",
    ]);

    const rows = await getDb()
      .select()
      .from(users)
      .where(eq(users.email, email));

    expect(rows).toHaveLength(1);
  });

  test("a signup request for an existing account preserves its identity", async () => {
    const user = await testUser();
    const token = await request(user.email);

    await expect(readSignInLink(token, new Date())).resolves.toStrictEqual({
      needsName: false,
    });

    await continueSignIn(token);

    await expect(findUserByEmail(user.email)).resolves.toStrictEqual(user);

    await endRateLimitWindowsFor({ address: user.email });
    await endRateLimitWindowsFor({ clientKey: testClientAddress(user.email) });
  });

  test("verification completes the account a quest invitation made before confirmation, naming it", async () => {
    const email = newAddress();
    const token = await request(email);
    await getDb().insert(users).values({ email, accountState: "invited" });
    const existing = await findUserByEmail(email);
    requireTestCondition(existing !== undefined, "No invited account");

    await expect(readSignInLink(token, new Date())).resolves.toStrictEqual({
      needsName: true,
    });
    await expect(confirm(token)).resolves.toBe("authenticated");
    await expect(findUserByEmail(email)).resolves.toStrictEqual({
      ...existing,
      name: "Mabel",
      accountState: "signed_up",
    });
  });

  test("signing out everywhere revokes pending verification for that account", async () => {
    const user = await testUser();
    const token = await emailedLoginToken(user);
    await endEverySession(user.id);

    await expect(confirm(token)).resolves.toBe("invalid");
  });

  test("sign-up requests share the public email request limits", async () => {
    const email = newAddress();
    await request(email);
    await request(email);
    await request(email);
    const sent = await emailsTo(email);
    await requestSignInLink({
      email,
      requestHeaders: new Headers({
        "x-forwarded-for": testClientAddress(email),
      }),
    });
    await afterTasksDone();

    await expect(emailsTo(email)).resolves.toStrictEqual(sent);
    await expect(findUserByEmail(email)).resolves.toBeUndefined();
  });

  test.each([
    "",
    "   ",
    "{name}",
    "two\nlines",
    "x".repeat(USER_NAME_MAX_LENGTH + 1),
  ])(
    "signup refuses invalid name %j without consuming verification",
    async (name) => {
      const email = newAddress();
      const token = await request(email);
      const form = new FormData();
      form.set("token", token);
      form.set("name", name);

      await expect(continueSignInAction(form)).resolves.toStrictEqual({
        kind: "invalid",
        message: LINK_PAGE_COPY.nameInvalid,
      });
      await expect(confirm(token, { ...MABEL, name })).resolves.toBe(
        "needs-name",
      );
      await expect(findUserByEmail(email)).resolves.toBeUndefined();
      await expect(readSignInLink(token, new Date())).resolves.toStrictEqual({
        needsName: true,
      });
      await expect(
        confirm(token, { ...MABEL, name: "  Mabel  " }),
      ).resolves.toBe("authenticated");
      expect((await findUserByEmail(email))?.name).toBe("Mabel");
    },
  );

  test("use_case_sign_up saves the time zone the new user chose", async () => {
    const email = newAddress();
    const token = await request(email);
    await confirm(token, { ...MABEL, timeZone: "America/New_York" });

    expect((await findUserByEmail(email))?.timeZone).toBe("America/New_York");
  });

  test.each(["Mars/Olympus_Mons", ""])(
    "sign-up saves UTC for the unknown time zone %j",
    async (timeZone) => {
      const email = newAddress();
      const token = await request(email);
      await confirm(token, { ...MABEL, timeZone });

      expect((await findUserByEmail(email))?.timeZone).toBe("UTC");
    },
  );

  test("use_case_life signing up or in makes one Life, before any page reads it", async () => {
    const email = newAddress();
    await continueSignIn(await request(email));
    const user = await findUserByEmail(email);
    requireTestCondition(user !== undefined, "No verified account was created");

    await expect(livesOf(user.id)).resolves.toStrictEqual([LIFE_NAME]);

    await continueSignIn(await emailedLoginToken(user));

    await expect(livesOf(user.id)).resolves.toStrictEqual([LIFE_NAME]);

    const earlier = await testUser();

    await expect(livesOf(earlier.id)).resolves.toStrictEqual([]);

    await continueSignIn(await emailedLoginToken(earlier));

    await expect(livesOf(earlier.id)).resolves.toStrictEqual([LIFE_NAME]);
  });
});
