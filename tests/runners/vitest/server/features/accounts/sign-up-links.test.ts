import { eq, inArray } from "drizzle-orm";
import { afterEach, describe, expect, test } from "vitest";
import { afterTasksDone } from "#tests/runners/vitest/server/shared/after-test-kit.ts";
import { testClientAddress } from "#tests/runners/vitest/server/shared/client-address-test-kit.ts";
import {
  continueForm,
  continueSignIn,
  emailLinkToken,
  emailSentTo,
} from "#tests/runners/vitest/server/shared/sign-in-link-test-kit.ts";
import { emailsTo } from "#tests/shared/outbox-files-test-kit.ts";
import { endRateLimitWindowsFor } from "#tests/shared/test-database/rate-limit-test-kit.ts";
import {
  findUserByEmail,
  testUser,
} from "#tests/shared/test-database/user-test-kit.ts";
import { continueSignInAction } from "@/actions/features/accounts/continue-sign-in-action.ts";
import { USER_NAME_MAX } from "@/constants/features/accounts/accounts.ts";
import { ACCOUNT_COPY } from "@/copy/features/accounts/account.ts";
import { authenticateEmailedLink } from "@/server/features/accounts/authenticate-emailed-link.ts";
import { readSignInLink } from "@/server/features/accounts/sign-in-link-reads.ts";
import { requestSignInLink } from "@/server/features/accounts/sign-in-links.ts";
import type { SignUpDetails } from "@/server/features/accounts/sign-in-writes.ts";
import { checkUserName } from "@/server/features/accounts/user-name.ts";
import { getDb } from "@/server/shared/db/client.ts";
import { users } from "@/server/shared/db/tables/users.ts";

const TOKEN_LENGTH = 43;
const OVERSIZED_TOKEN_LENGTH = 4096;
const MABEL: SignUpDetails = {
  name: checkUserName("Mabel"),
  timeZone: "UTC",
};
const addresses: string[] = [];

function newAddress(): string {
  const email = `signup-${crypto.randomUUID()}@example.test`;
  addresses.push(email);
  return email;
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

describe("sign-up links", () => {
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

    expect(user?.name).toBe("Mabel");
    expect(user?.accountState).toBe("signed_up");
    await expect(confirm(token)).resolves.toBe("invalid");
  });

  test("using one requested link does not stop another", async () => {
    const email = newAddress();
    const first = await request(email);
    const second = await request(email);

    await expect(confirm(first)).resolves.toBe("authenticated");
    await expect(readSignInLink(second, new Date())).resolves.toStrictEqual({
      needsName: false,
    });
    await expect(confirm(second)).resolves.toBe("authenticated");
  });

  test.for([
    { kind: "empty", token: "" },
    { kind: "malformed", token: "malformed" },
    { kind: "unknown", token: "a".repeat(TOKEN_LENGTH) },
    { kind: "oversized", token: "x".repeat(OVERSIZED_TOKEN_LENGTH) },
  ])(
    "a token that is $kind opens no link and signs no one up",
    async ({ token }) => {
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

  test.for([
    { name: "", message: ACCOUNT_COPY.nameRequired },
    { name: "   ", message: ACCOUNT_COPY.nameRequired },
    { name: "two\nlines", message: ACCOUNT_COPY.nameProblems["multi-line"] },
    {
      name: "x".repeat(USER_NAME_MAX + 1),
      message: ACCOUNT_COPY.nameProblems["too-long"],
    },
  ])(
    "signup refuses invalid name $name without consuming verification",
    async ({ name, message }) => {
      const email = newAddress();
      const token = await request(email);

      await expect(
        continueSignInAction(continueForm(token, name)),
      ).resolves.toStrictEqual({
        kind: "invalid",
        message,
      });
      await expect(
        confirm(token, { ...MABEL, name: checkUserName(name) }),
      ).resolves.toBe("needs-name");
      await expect(findUserByEmail(email)).resolves.toBeUndefined();
      await expect(readSignInLink(token, new Date())).resolves.toStrictEqual({
        needsName: true,
      });
      await expect(
        confirm(token, { ...MABEL, name: checkUserName("  Mabel  ") }),
      ).resolves.toBe("authenticated");
      expect((await findUserByEmail(email))?.name).toBe("Mabel");
    },
  );

  test("sign-up saves the time zone the new user chose", async () => {
    const email = newAddress();
    const token = await request(email);
    await confirm(token, { ...MABEL, timeZone: "America/New_York" });

    expect((await findUserByEmail(email))?.timeZone).toBe("America/New_York");
  });

  test.for(["Mars/Olympus_Mons", ""])(
    "sign-up saves UTC for the unknown time zone %j",
    async (timeZone) => {
      const email = newAddress();
      const token = await request(email);
      await confirm(token, { ...MABEL, timeZone });

      expect((await findUserByEmail(email))?.timeZone).toBe("UTC");
    },
  );
});
