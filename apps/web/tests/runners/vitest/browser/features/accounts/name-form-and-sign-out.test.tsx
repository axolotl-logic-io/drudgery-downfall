import { redirect } from "next/navigation";
import { createRoot } from "react-dom/client";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import { render } from "vitest-browser-react";
import { NameForm } from "@/components/features/accounts/name-form.tsx";
import { SignOutButtons } from "@/components/features/accounts/sign-out-buttons.tsx";
import { USER_NAME_MAX } from "@/constants/features/accounts/accounts.ts";
import { ACCOUNT_COPY } from "@/copy/features/accounts/account.ts";
import { named } from "../../../../../shared/stable/named.ts";
import { retype } from "../../shared/stable/browser.ts";
import {
  setNameAction,
  signOutAction,
  signOutEverywhereAction,
} from "./account-actions-test-kit.ts";

vi.mock(
  import("@/actions/features/accounts/profile-actions.ts"),
  () => import("./account-actions-test-kit.ts"),
);
vi.mock(
  import("@/actions/features/accounts/settings-actions.ts"),
  () => import("./account-actions-test-kit.ts"),
);

function button(name: string): ReturnType<typeof page.getByRole> {
  return page.getByRole(...named("button", name));
}

function nameField(): ReturnType<typeof page.getByRole> {
  return page.getByRole(...named("textbox", ACCOUNT_COPY.nameLabel));
}

describe("the name form", () => {
  beforeEach(async () => {
    await render(<NameForm name="Mabel" />);
    await button(ACCOUNT_COPY.rename).click();
  });

  test("a name over the limit stays in the field, which says how to fix it", async () => {
    const long = "f".repeat(USER_NAME_MAX + 1);
    setNameAction.mockResolvedValueOnce({
      kind: "invalid",
      message: ACCOUNT_COPY.nameProblems["too-long"],
    });
    await retype(nameField(), long);
    await button(ACCOUNT_COPY.saveName).click();

    await expect.element(nameField()).toBeInvalid();
    await expect.element(nameField()).toHaveFocus();
    await expect
      .element(nameField())
      .toHaveAccessibleDescription(
        `${ACCOUNT_COPY.nameHint} ${ACCOUNT_COPY.nameProblems["too-long"]}`,
      );
    await expect.element(nameField()).toHaveValue(long);
  });

  test("a failure is announced, and Save takes focus back", async () => {
    setNameAction.mockResolvedValueOnce({
      kind: "error",
      message: ACCOUNT_COPY.nameFailed,
    });
    await nameField().fill("Waddles");
    await button(ACCOUNT_COPY.saveName).click();

    await expect
      .element(page.getByRole("alert"))
      .toHaveTextContent(ACCOUNT_COPY.nameFailed);
    await expect.element(nameField()).toBeValid();
    await expect.element(button(ACCOUNT_COPY.saveName)).toHaveFocus();
  });

  test("pressing Escape drops the draft and goes back to Rename", async () => {
    await nameField().fill("Waddles");
    await userEvent.keyboard("{Escape}");

    await expect.element(button(ACCOUNT_COPY.rename)).toHaveFocus();
    await expect
      .element(page.getByRole(...named("heading", "Mabel")))
      .toBeVisible();
    expect(setNameAction).not.toHaveBeenCalled();
  });
});

describe("the Sign out buttons", () => {
  test("the one for this browser waits while it runs", async () => {
    const answer = Promise.withResolvers<never>();
    signOutAction.mockReturnValueOnce(answer.promise);
    await render(<SignOutButtons />);
    await button(ACCOUNT_COPY.signOut).click();

    await expect.element(button(ACCOUNT_COPY.signOut)).toBeDisabled();

    answer.reject(new TypeError("Failed to fetch"));

    await expect.element(button(ACCOUNT_COPY.signOut)).toBeEnabled();
  });

  test("a redirect after signing out goes on to Next", async () => {
    signOutAction.mockImplementation(() => redirect("/login"));
    const passedOn = Promise.withResolvers<unknown>();
    const container = document.createElement("div");
    document.body.append(container);
    const root = createRoot(container, { onUncaughtError: passedOn.resolve });
    root.render(<SignOutButtons />);
    try {
      await button(ACCOUNT_COPY.signOut).click();

      await expect(passedOn.promise).resolves.toMatchObject({
        message: "NEXT_REDIRECT",
      });
    } finally {
      root.unmount();
      container.remove();
    }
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
