import { describe, expect, test } from "vitest";
import { formOf } from "#tests/runners/vitest/server/shared/form-test-kit.ts";
import { signIn } from "#tests/runners/vitest/server/shared/session-test-kit.ts";
import { t } from "#tests/shared/site-text.ts";
import { findUserByEmail, testUser } from "#tests/shared/test-database/user-test-kit.ts";
import { setNameAction } from "@/actions/features/accounts/settings-actions.ts";
import { USER_NAME_MAX } from "@/shared/constants/accounts.ts";

describe("setting a name", () => {
  test("a name is saved trimmed for the signed-in user alone, and an invalid one is refused", async () => {
    const user = await testUser();
    const other = await testUser();
    await signIn(user);
    const form = formOf({ name: "  Mabel ", userId: other.id });

    await expect(setNameAction({ kind: "idle" }, form)).resolves.toStrictEqual({
      kind: "saved",
    });
    await expect(findUserByEmail(user.email)).resolves.toMatchObject({
      name: "Mabel",
    });
    await expect(findUserByEmail(other.email)).resolves.toMatchObject({
      name: other.name,
    });

    form.set("name", "x".repeat(USER_NAME_MAX + 1));

    await expect(setNameAction({ kind: "idle" }, form)).resolves.toStrictEqual({
      kind: "problem",
      field: "name",
      text: t("account.nameProblems.too-long", { max: USER_NAME_MAX }),
    });
    await expect(findUserByEmail(user.email)).resolves.toMatchObject({
      name: "Mabel",
    });
  });

  test("a form without a name is refused, not thrown", async () => {
    await signIn(await testUser());

    await expect(setNameAction({ kind: "idle" }, new FormData())).resolves.toStrictEqual({
      kind: "problem",
      field: "name",
      text: t("account.nameRequired"),
    });
  });
});
