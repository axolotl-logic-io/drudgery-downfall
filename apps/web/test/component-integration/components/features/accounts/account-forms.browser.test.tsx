// Profile's name form, the form that asks for a sign-in link, and Settings'
// Sign out buttons: where focus goes, and what waits while a request runs.

import type { ComponentProps } from "react";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import { render } from "vitest-browser-react";
import type { setNameAction } from "@/actions/features/accounts/profile-actions.ts";
import type {
  setTimeZoneAction,
  signOutAction,
  signOutEverywhereAction,
} from "@/actions/features/accounts/settings-actions.ts";
import { LinkRequestForm } from "@/components/features/accounts/link-request-form.tsx";
import { NameForm } from "@/components/features/accounts/name-form.tsx";
import { SignOutButtons } from "@/components/features/accounts/sign-out-buttons.tsx";
import { USER_NAME_MAX } from "@/constants/features/accounts/accounts.ts";
import { ACCOUNT_COPY } from "@/copy/features/accounts/account.ts";
import { LOGIN_COPY } from "@/copy/features/accounts/login.ts";
import type { LinkRequestState } from "@/domain/features/accounts/link-request-state.ts";
import { holdAction } from "../../../../support/hold-action-test-kit.ts";
import { retype } from "../../../../support/stable/browser.ts";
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

const EMAIL = "mabel@example.com";

describe("the name form", () => {
  beforeEach(async () => {
    await render(<NameForm name="Mabel" />);
    await button(ACCOUNT_COPY.rename).click();
  });

  test("a name over the limit stays in the field, which says how to fix it", async () => {
    const long = "f".repeat(USER_NAME_MAX + 1);
    profile.setNameAction.mockResolvedValueOnce({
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

describe("the form that asks for a sign-in link", () => {
  test.each<{
    readonly outcome: string;
    readonly answer: Exclude<LinkRequestState, { kind: "idle" }>;
  }>([
    {
      outcome: "is sent",
      answer: { kind: "sent", message: LOGIN_COPY.checkEmail, email: EMAIL },
    },
    {
      outcome: "is refused",
      answer: {
        kind: "invalid",
        field: "email",
        message: LOGIN_COPY.needsEmail,
        email: EMAIL,
      },
    },
    {
      outcome: "fails",
      answer: { kind: "error", message: LOGIN_COPY.sendFailed, email: EMAIL },
    },
  ])(
    "its button keeps focus while the request runs and once it $outcome",
    { tags: ["keyboard-focus"] },
    async ({ answer }) => {
      const action = vi.fn<ComponentProps<typeof LinkRequestForm>["action"]>();
      const request = holdAction(action);
      await render(<LinkRequestForm action={action} words={LOGIN_COPY} />);
      const send = button(LOGIN_COPY.send);
      await page
        .getByRole(...named("textbox", LOGIN_COPY.emailLabel))
        .fill(EMAIL);
      await send.click();
      await request.called;

      await expect.element(page.getByText(LOGIN_COPY.sending)).toBeVisible();
      await expect.element(send).toHaveFocus();

      await userEvent.keyboard("{Enter}");
      request.answer(answer);

      await expect.element(page.getByText(answer.message)).toBeVisible();
      await expect.element(send).toHaveFocus();
      expect(action).toHaveBeenCalledTimes(1);
    },
  );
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
