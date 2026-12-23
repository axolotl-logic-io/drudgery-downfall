// Setting a time zone, against the test database: Settings saves the signed-in user's time zone, and refuses a
// name the site doesn't know.

import { describe, expect, test } from "vitest";
import { setTimeZoneAction } from "@/actions/features/accounts/settings-actions.ts";
import { ACCOUNT_COPY } from "@/copy/features/accounts/account.ts";
import {
  findUserByEmail,
  testUser,
} from "../../../support/test-database/user-test-kit.ts";
import { formOf } from "../../test-database/form-test-kit.ts";
import { signIn } from "../../test-database/session-test-kit.ts";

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

  test.each(["Mars/Olympus_Mons", "", "UTC; drop table users"])(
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
