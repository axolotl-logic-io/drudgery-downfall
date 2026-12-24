import type { JSX } from "react";
import { describe, expect, test, vi } from "vitest";
import { page } from "vitest/browser";
import { render } from "vitest-browser-react";
import { continueSignInAction } from "@/actions/features/accounts/continue-sign-in-action.ts";
import { setNameAction } from "@/actions/features/accounts/profile-actions.ts";
import {
  setTimeZoneAction,
  signOutAction,
  signOutEverywhereAction,
} from "@/actions/features/accounts/settings-actions.ts";
import { ContinueForm } from "@/components/features/accounts/continue-form.tsx";
import { LinkRequestForm } from "@/components/features/accounts/link-request-form.tsx";
import { NameForm } from "@/components/features/accounts/name-form.tsx";
import { SignOutButtons } from "@/components/features/accounts/sign-out-buttons.tsx";
import { TimeZoneForm } from "@/components/features/accounts/time-zone-form.tsx";
import { ACCOUNT_COPY } from "@/copy/features/accounts/account.ts";
import { LINK_PAGE_COPY, LOGIN_COPY } from "@/copy/features/accounts/login.ts";
import { named } from "../../../../../shared/stable/named.ts";
import { chooseOption } from "../../shared/stable/combobox.browser.ts";

vi.mock(
  import("@/actions/features/accounts/continue-sign-in-action.ts"),
  () => import("./account-actions-test-kit.ts"),
);
vi.mock(
  import("@/actions/features/accounts/profile-actions.ts"),
  () => import("./account-actions-test-kit.ts"),
);
vi.mock(
  import("@/actions/features/accounts/settings-actions.ts"),
  () => import("./account-actions-test-kit.ts"),
);

const DROPPED = new TypeError("Failed to fetch");
const TIME_ZONES = ["America/New_York", "Pacific/Auckland", "UTC"];

function button(name: string): ReturnType<typeof page.getByRole> {
  return page.getByRole(...named("button", name));
}

function nameField(): ReturnType<typeof page.getByRole> {
  return page.getByRole(...named("textbox", ACCOUNT_COPY.nameLabel));
}

function continueForm(isSignup: boolean): JSX.Element {
  return (
    <ContinueForm
      token="verification"
      destination={undefined}
      signup={isSignup}
      timeZones={TIME_ZONES}
    />
  );
}

function alert(message: string): ReturnType<typeof page.getByRole> {
  return page.getByRole("alert").filter({ hasText: message });
}

describe("account forms that get no answer", () => {
  test("the name form keeps the name, and saves it on the next try", async () => {
    vi.mocked(setNameAction)
      .mockRejectedValueOnce(DROPPED)
      .mockResolvedValueOnce({ kind: "saved" });
    await render(<NameForm name="Mabel" />);
    await button(ACCOUNT_COPY.rename).click();
    await nameField().fill("Waddles");
    await button(ACCOUNT_COPY.saveName).click();

    await expect.element(alert(ACCOUNT_COPY.nameFailed)).toBeVisible();
    await expect.element(nameField()).toHaveValue("Waddles");
    await expect.element(button(ACCOUNT_COPY.saveName)).toHaveFocus();

    await button(ACCOUNT_COPY.saveName).click();

    await expect.element(button(ACCOUNT_COPY.rename)).toHaveFocus();
    await expect
      .element(page.getByRole("status"))
      .toHaveTextContent(ACCOUNT_COPY.nameSaved);
  });

  test("the time zone form keeps the zone", async () => {
    vi.mocked(setTimeZoneAction).mockRejectedValueOnce(DROPPED);
    await render(<TimeZoneForm saved="UTC" choices={TIME_ZONES} />);
    const timeZone = page.getByRole(
      ...named("combobox", ACCOUNT_COPY.timeZoneLabel),
    );
    await chooseOption(timeZone, "Pacific/Auckland");
    await button(ACCOUNT_COPY.saveTimeZone).click();

    await expect.element(alert(ACCOUNT_COPY.timeZoneFailed)).toBeVisible();
    await expect.element(timeZone).toHaveValue("Pacific/Auckland");
  });

  test("the sign-in form keeps the email address", async () => {
    await render(
      <LinkRequestForm
        action={vi.fn().mockRejectedValue(DROPPED)}
        words={LOGIN_COPY}
      />,
    );
    const email = page.getByRole(...named("textbox", LOGIN_COPY.emailLabel));
    await email.fill("mabel@example.com");
    await button(LOGIN_COPY.send).click();

    await expect.element(alert(LOGIN_COPY.sendFailed)).toBeVisible();
    await expect.element(email).toHaveValue("mabel@example.com");
    await expect.element(page.getByRole("status")).toBeEmptyDOMElement();
    await expect.element(button(LOGIN_COPY.send)).toHaveFocus();
  });

  test("the sign-up form keeps the name", async () => {
    vi.mocked(continueSignInAction).mockRejectedValueOnce(DROPPED);
    await render(continueForm(true));
    await nameField().fill("Mabel");
    await button(LINK_PAGE_COPY.continue).click();

    await expect.element(alert(LINK_PAGE_COPY.continueFailed)).toBeVisible();
    await expect.element(nameField()).toHaveValue("Mabel");
  });

  test("the sign-in link's Continue can be pressed again", async () => {
    vi.mocked(continueSignInAction).mockRejectedValueOnce(DROPPED);
    await render(continueForm(false));
    await button(LINK_PAGE_COPY.continue).click();

    await expect.element(alert(LINK_PAGE_COPY.continueFailed)).toBeVisible();
    await expect.element(button(LINK_PAGE_COPY.continue)).toBeEnabled();
    await expect.element(button(LINK_PAGE_COPY.continue)).toHaveFocus();
  });

  test("the Sign out button says it failed", async () => {
    vi.mocked(signOutAction).mockRejectedValueOnce(DROPPED);
    await render(<SignOutButtons />);
    await button(ACCOUNT_COPY.signOut).click();

    await expect.element(alert(ACCOUNT_COPY.signOutFailed)).toBeVisible();
  });

  test("the Sign out everywhere button says it failed", async () => {
    vi.mocked(signOutEverywhereAction).mockRejectedValueOnce(DROPPED);
    await render(<SignOutButtons />);
    await button(ACCOUNT_COPY.signOutEverywhere).click();
    await page
      .getByRole("alertdialog")
      .getByRole(...named("button", ACCOUNT_COPY.signOutEverywhere))
      .click();

    await expect.element(alert(ACCOUNT_COPY.signOutFailed)).toBeVisible();
  });
});
