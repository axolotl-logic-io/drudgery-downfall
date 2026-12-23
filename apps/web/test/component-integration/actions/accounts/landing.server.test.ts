import { describe, expect, test } from "vitest";
import { continueSignInAction } from "@/actions/features/accounts/continue-sign-in.ts";
import { HOME_PATH } from "@/constants/shared/routes.ts";
import { currentUser } from "@/server/features/accounts/current-user.ts";
import { newToken } from "@/server/features/accounts/emailed-link.ts";
import { testData } from "../../../support/test-database/data-test-kit.ts";
import { testUser } from "../../../support/test-database/user-test-kit.ts";
import { expectRedirect } from "../../test-database/navigation-test-kit.ts";
import { emailedLoginToken } from "../../test-database/sign-in-link-test-kit.ts";

const OVERSIZED_TOKEN_LENGTH = 4096;

describe("sign-in landing destination", () => {
  test.each([
    { name: "missing", fields: {} },
    { name: "an external URL", fields: { next: "https://example.test" } },
    { name: "a protocol-relative URL", fields: { next: "//example.test" } },
    { name: "a path with parent traversal", fields: { next: "/../account" } },
  ])("opens Home when the return destination is $name", async ({ fields }) => {
    const user = await testUser();
    const form = new FormData();
    for (const [key, value] of Object.entries(fields)) {
      form.set(key, value);
    }
    form.set("token", await emailedLoginToken(user));
    await expectRedirect(() => continueSignInAction(form), HOME_PATH);

    expect((await currentUser())?.id).toBe(user.id);
  });

  test("preserves an explicit return to an authorized quest", async () => {
    const user = await testUser();
    const quest = await testData(user).quest();
    const destination = `/grimoires/${quest.id}`;
    const form = new FormData();
    form.set("token", await emailedLoginToken(user));
    form.set("next", destination);
    await expectRedirect(() => continueSignInAction(form), destination);

    expect((await currentUser())?.id).toBe(user.id);
  });

  test.each(["invalid", newToken(), "x".repeat(OVERSIZED_TOKEN_LENGTH)])(
    "an unrecognized sign-in token cannot open a return destination or create a session",
    async (token) => {
      const form = new FormData();
      form.set("token", token);
      form.set("next", "/grimoires");
      await expectRedirect(() => continueSignInAction(form), "/login/link");

      await expect(currentUser()).resolves.toBeUndefined();
    },
  );
});
