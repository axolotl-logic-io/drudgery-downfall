import { describe, expect, test } from "vitest";
import { formOf } from "#tests/runners/vitest/server/shared/form-test-kit.ts";
import { signIn } from "#tests/runners/vitest/server/shared/session-test-kit.ts";
import {
  findUserByEmail,
  testUser,
} from "#tests/shared/test-database/user-test-kit.ts";
import { setTimeZoneAction } from "@/actions/features/accounts/settings-actions.ts";
import { ACCOUNT_COPY } from "@/copy/features/accounts/account.ts";

describe("setting a time zone", () => {
  test("saves the signed-in user's time zone, and no one else's", async () => {
    const [user, other] = [await testUser(), await testUser()];
    await signIn(user);

    await expect(
      setTimeZoneAction(
        { kind: "idle" },
        formOf({ timeZone: "America/Chicago", userId: other.id }),
      ),
    ).resolves.toStrictEqual({ kind: "saved" });
    expect((await findUserByEmail(user.email))?.timeZone).toBe(
      "America/Chicago",
    );
    expect((await findUserByEmail(other.email))?.timeZone).toBe("UTC");
  });

  test.for(["Mars/Olympus_Mons", "", "UTC; drop table users"])(
    "refuses the unknown time zone %j and keeps the saved one",
    async (timeZone) => {
      const user = await testUser();
      await signIn(user);

      await expect(
        setTimeZoneAction({ kind: "idle" }, formOf({ timeZone })),
      ).resolves.toStrictEqual({
        kind: "invalid",
        message: ACCOUNT_COPY.timeZoneUnknown,
      });
      expect((await findUserByEmail(user.email))?.timeZone).toBe("UTC");
    },
  );
});
