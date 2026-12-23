import { describe, expect, test } from "vitest";
import { setNameAction } from "@/actions/features/accounts/profile-actions.ts";
import { ACCOUNT_COPY } from "@/copy/features/accounts/account.ts";
import {
  findUserByEmail,
  testUser,
} from "../../../support/test-database/user-test-kit.ts";
import { formOf } from "../../test-database/form-test-kit.ts";
import { signIn } from "../../test-database/session-test-kit.ts";

describe("set name", () => {
  test("a name is saved trimmed for the signed-in user alone, and an invalid or empty one is refused", async () => {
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

    form.set("name", "{x}");

    await expect(setNameAction({ kind: "idle" }, form)).resolves.toStrictEqual({
      kind: "invalid",
      message: ACCOUNT_COPY.nameProblems.braces,
    });
    await expect(findUserByEmail(user.email)).resolves.toMatchObject({
      name: "Mabel",
    });

    form.set("name", "");

    await expect(setNameAction({ kind: "idle" }, form)).resolves.toStrictEqual({
      kind: "invalid",
      message: ACCOUNT_COPY.nameRequired,
    });
    await expect(findUserByEmail(user.email)).resolves.toMatchObject({
      name: "Mabel",
    });
  });

  test("a form without a name is refused, not thrown", async () => {
    await signIn(await testUser());

    await expect(
      setNameAction({ kind: "idle" }, new FormData()),
    ).resolves.toStrictEqual({
      kind: "invalid",
      message: ACCOUNT_COPY.nameRequired,
    });
  });
});
