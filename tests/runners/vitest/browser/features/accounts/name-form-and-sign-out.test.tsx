import { redirect } from "next/navigation";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import { render } from "vitest-browser-react";
import {
  fieldState,
  refusedField,
} from "#tests/runners/vitest/browser/shared/refused-field-test-kit.ts";
import {
  errorPassedOn,
  renderInSite,
} from "#tests/runners/vitest/browser/shared/render-in-site-test-kit.tsx";
import { retype } from "#tests/runners/vitest/browser/shared/stable/browser.ts";
import { named } from "#tests/shared/stable/named.ts";
import {
  setNameAction,
  signOutAction,
  signOutEverywhereAction,
} from "@/actions/features/accounts/settings-actions.ts";
import { NameForm } from "@/components/features/accounts/name-form.tsx";
import { SignOutButtons } from "@/components/features/accounts/sign-out-buttons.tsx";
import { USER_NAME_MAX } from "@/constants/features/accounts/accounts.ts";
import { ACCOUNT_COPY } from "@/copy/features/accounts/account.ts";
import { button, nameField } from "./account-form-test-kit.ts";

describe("the name form", () => {
  beforeEach(async () => {
    await renderInSite(<NameForm name="Mabel" />);
    await button(ACCOUNT_COPY.rename).click();
  });

  test("a name over the limit stays in the field, which says how to fix it", async () => {
    const long = "f".repeat(USER_NAME_MAX + 1);
    vi.mocked(setNameAction).mockResolvedValueOnce({
      kind: "invalid",
      message: ACCOUNT_COPY.nameProblems["too-long"],
    });
    await retype(nameField(), long);
    await button(ACCOUNT_COPY.saveName).click();

    await expect
      .poll(() => fieldState(nameField()))
      .toStrictEqual(
        refusedField(
          long,
          `${ACCOUNT_COPY.nameHint} ${ACCOUNT_COPY.nameProblems["too-long"]}`,
        ),
      );
  });

  test.for([
    {
      answer: "a failure",
      reply: (): ReturnType<typeof setNameAction> =>
        Promise.resolve({ kind: "error", message: ACCOUNT_COPY.nameFailed }),
    },
    {
      answer: "no answer",
      reply: (): ReturnType<typeof setNameAction> =>
        Promise.reject(new TypeError("Failed to fetch")),
    },
  ])(
    "$answer is announced and keeps the name, and Save takes focus back",
    async ({ reply }) => {
      vi.mocked(setNameAction).mockImplementationOnce(reply);
      await nameField().fill("Waddles");
      await button(ACCOUNT_COPY.saveName).click();

      await expect
        .element(page.getByRole("alert"))
        .toHaveTextContent(ACCOUNT_COPY.nameFailed);
      await expect.element(nameField()).toBeValid();
      await expect.element(nameField()).toHaveValue("Waddles");
      await expect.element(button(ACCOUNT_COPY.saveName)).toHaveFocus();
    },
  );

  test("a name that failed to save can be saved on the next try", async () => {
    vi.mocked(setNameAction)
      .mockRejectedValueOnce(new TypeError("Failed to fetch"))
      .mockResolvedValueOnce({ kind: "saved" });
    await nameField().fill("Waddles");
    await button(ACCOUNT_COPY.saveName).click();

    await expect.element(page.getByRole("alert")).toBeVisible();

    await button(ACCOUNT_COPY.saveName).click();

    await expect.element(button(ACCOUNT_COPY.rename)).toHaveFocus();
    await expect
      .element(page.getByRole("status"))
      .toHaveTextContent(ACCOUNT_COPY.nameSaved);
  });

  test("pressing Escape drops the draft and goes back to Rename", async () => {
    await nameField().fill("Waddles");
    await userEvent.keyboard("{Escape}");

    await expect.element(button(ACCOUNT_COPY.rename)).toHaveFocus();
    await expect.element(page.getByText("Mabel")).toBeVisible();
    expect(setNameAction).not.toHaveBeenCalled();
  });
});

describe("the Sign out buttons", () => {
  test("the one for this browser waits while it runs", async () => {
    const answer = Promise.withResolvers<never>();
    vi.mocked(signOutAction).mockReturnValueOnce(answer.promise);
    await render(<SignOutButtons />);
    await button(ACCOUNT_COPY.signOut).click();

    await expect.element(button(ACCOUNT_COPY.signOut)).toBeDisabled();

    answer.reject(new TypeError("Failed to fetch"));

    await expect.element(button(ACCOUNT_COPY.signOut)).toBeEnabled();
  });

  test("a redirect after signing out goes on to Next", async () => {
    vi.mocked(signOutAction).mockImplementation(() => redirect("/login"));

    await expect(
      errorPassedOn(<SignOutButtons />, () =>
        button(ACCOUNT_COPY.signOut).click(),
      ),
    ).resolves.toMatchObject({ message: "NEXT_REDIRECT" });
  });

  test("cancelling signs nothing out", async () => {
    await render(<SignOutButtons />);
    await button(ACCOUNT_COPY.signOutEverywhere).click();
    const dialog = page.getByRole(
      ...named("alertdialog", ACCOUNT_COPY.signOutEverywhereTitle),
    );
    await dialog.getByRole(...named("button", ACCOUNT_COPY.cancel)).click();

    await expect.element(dialog).not.toBeInTheDocument();
    expect(signOutEverywhereAction).not.toHaveBeenCalled();
  });
});
