import { eq } from "drizzle-orm";
import { describe, expect, test } from "vitest";
import { continueSignInAction } from "@/actions/features/accounts/continue-sign-in-action.ts";
import { HOME_PATH } from "@/constants/shared/routes.ts";
import { currentUser } from "@/server/features/accounts/current-user.ts";
import { requestSignInLink } from "@/server/features/accounts/sign-in-links.ts";
import { getDb } from "@/server/shared/db/client.ts";
import { sessions } from "@/server/shared/db/tables/sessions.ts";
import { requireTestCondition } from "../../../../../shared/condition-test-kit.ts";
import { endRateLimitWindowsFor } from "../../../../../shared/test-database/rate-limit-test-kit.ts";
import { findUserByEmail } from "../../../../../shared/test-database/user-test-kit.ts";
import { testClientAddress } from "../../shared/client-address-test-kit.ts";
import { expectRedirect } from "../../shared/navigation-test-kit.ts";

import {
  continueForm,
  emailLinkToken,
  emailSentTo,
} from "../../shared/sign-in-link-test-kit.ts";

const ADMIN_EMAIL = "me@modestprogress.com";

describe("initial admin", () => {
  test("the initial admin must prove ownership by normal emailed-link confirmation before signing in", async () => {
    const client = testClientAddress();
    const admin = await findUserByEmail(ADMIN_EMAIL);
    requireTestCondition(
      admin !== undefined,
      "The initial admin was not created",
    );

    expect(admin.role).toBe("admin");
    await expect(currentUser()).resolves.toBeUndefined();

    try {
      const message = await emailSentTo(ADMIN_EMAIL, () =>
        requestSignInLink({
          email: ` ${ADMIN_EMAIL.toUpperCase()} `,
          requestHeaders: new Headers({
            "x-forwarded-for": client,
          }),
        }),
      );
      const token = emailLinkToken(message);

      await expect(currentUser()).resolves.toBeUndefined();

      await expectRedirect(
        () => continueSignInAction(continueForm(token)),
        HOME_PATH,
      );

      expect((await currentUser())?.id).toBe(admin.id);
      expect((await currentUser())?.role).toBe("admin");
    } finally {
      await getDb().delete(sessions).where(eq(sessions.userId, admin.id));
      await endRateLimitWindowsFor({ address: ADMIN_EMAIL });
      await endRateLimitWindowsFor({ clientKey: client });
    }
  });
});
