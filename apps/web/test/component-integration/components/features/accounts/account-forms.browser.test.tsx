// Profile's name form and Settings' Sign out buttons: where focus goes, and
// what waits while a request runs.

import { beforeEach, describe, expect, test, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import { render } from "vitest-browser-react";
import type { setNameAction } from "@/actions/features/accounts/profile-actions.ts";
import type {
  setTimeZoneAction,
  signOutAction,
  signOutEverywhereAction,
} from "@/actions/features/accounts/settings-actions.ts";
import { NameForm } from "@/components/features/accounts/name-form.tsx";
import { SignOutButtons } from "@/components/features/accounts/sign-out-buttons.tsx";
import { ACCOUNT_COPY } from "@/copy/features/accounts/account.ts";
import { named } from "../../../../support/stable/named.ts";

const profile = vi.hoisted(() => ({
  setNameAction: vi.fn<typeof setNameAction>(),
}));
const settings = vi.hoisted(() => ({
  setTimeZoneAction: vi.fn<typeof setTimeZoneAction>(),
  signOutAction: vi.fn<typeof signOutAction>(),
  signOutEverywhereAction: vi.fn<typeof signOutEverywhereAction>(),
}));
vi.mock(
  import("@/actions/features/accounts/profile-actions.ts"),
  () => profile,
);
vi.mock(
  import("@/actions/features/accounts/settings-actions.ts"),
  () => settings,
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

  test("a refused name takes focus, with its problem on the field", async () => {
    profile.setNameAction.mockResolvedValueOnce({
      kind: "invalid",
      message: ACCOUNT_COPY.nameProblems.braces,
    });
    await nameField().fill("{Mabel}");
    await button(ACCOUNT_COPY.saveName).click();

    await expect.element(nameField()).toBeInvalid();
    await expect.element(nameField()).toHaveFocus();
    await expect
      .element(page.getByText(ACCOUNT_COPY.nameProblems.braces))
      .toBeVisible();
  });

  test("a failure is announced, and Save takes focus back", async () => {
    profile.setNameAction.mockResolvedValueOnce({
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
    expect(profile.setNameAction).not.toHaveBeenCalled();
  });
});

describe("the Sign out buttons", () => {
  test("the one for this browser waits while it runs", async () => {
    const answer = Promise.withResolvers<never>();
    settings.signOutAction.mockReturnValueOnce(answer.promise);
    await render(<SignOutButtons />);
    await button(ACCOUNT_COPY.signOut).click();

    await expect.element(button(ACCOUNT_COPY.signOut)).toBeDisabled();

    answer.reject(new TypeError("Failed to fetch"));

    await expect
      .element(page.getByRole("alert"))
      .toHaveTextContent(ACCOUNT_COPY.signOutFailed);
    await expect.element(button(ACCOUNT_COPY.signOut)).toBeEnabled();
  });

  test("cancelling signs nothing out", async () => {
    await render(<SignOutButtons />);
    await button(ACCOUNT_COPY.signOutEverywhere).click();
    const dialog = page.getByRole(
      ...named("alertdialog", ACCOUNT_COPY.signOutEverywhereTitle),
    );
    await dialog.getByRole(...named("button", ACCOUNT_COPY.cancel)).click();

    await expect.element(dialog).not.toBeInTheDocument();
    expect(settings.signOutEverywhereAction).not.toHaveBeenCalled();
  });
});
