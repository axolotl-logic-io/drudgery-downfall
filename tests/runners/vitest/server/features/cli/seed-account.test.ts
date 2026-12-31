import { describe, expect, test } from "vitest";
import { listGrimoires } from "#tests/runners/vitest/server/shared/grimoire-list-test-kit.ts";
import { requireTestCondition } from "#tests/shared/condition-test-kit.ts";
import {
  findUserByEmail,
  testAddress,
  testUser,
} from "#tests/shared/test-database/user-test-kit.ts";
import { seedNewAccount } from "@/cli/drudgery-db/features/sign-in/seed-account.ts";

const NAME = "Developer";

describe("seed account", () => {
  test("a new account is signed up under its own name and has sample grimoires", async () => {
    const email = testAddress();

    await expect(seedNewAccount({ email, name: NAME })).resolves.toBe("seeded");

    const account = await findUserByEmail(email);

    requireTestCondition(account !== undefined, "The account was saved");

    expect(account).toMatchObject({ name: NAME, accountState: "signed_up" });
    await expect(listGrimoires(account.id)).resolves.not.toHaveLength(0);
  });

  test("an account that exists gets no sample data", async () => {
    const user = await testUser();

    await expect(seedNewAccount({ email: user.email, name: NAME })).resolves.toBe("kept");
    await expect(findUserByEmail(user.email)).resolves.toStrictEqual(user);
    await expect(listGrimoires(user.id)).resolves.toStrictEqual([]);
  });

  test("a failed seed leaves no account, so the next run can seed it", async () => {
    const email = testAddress();
    const failure = new Error("The sample data was refused");

    await expect(seedNewAccount({ email, name: NAME }, () => Promise.reject(failure))).rejects.toBe(
      failure,
    );
    await expect(findUserByEmail(email)).resolves.toBeUndefined();
  });
});
