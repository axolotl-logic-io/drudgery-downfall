import type { ComponentProps, JSX } from "react";
import { describe, expect, test, vi } from "vitest";
import { type Locator, page } from "vitest/browser";
import { renderInSite } from "#tests/runners/vitest/browser/shared/render-in-site-test-kit.tsx";
import { chooseOption } from "#tests/runners/vitest/browser/shared/stable/combobox.browser.ts";
import { t } from "#tests/shared/site-text.ts";
import { named } from "#tests/shared/stable/named.ts";
import { continueSignInAction } from "@/actions/features/accounts/continue-sign-in-action.ts";
import {
  setTimeZoneAction,
  signOutEverywhereAction,
} from "@/actions/features/accounts/settings-actions.ts";
import { ContinueForm } from "@/components/features/accounts/continue-form.tsx";
import { LinkRequestForm } from "@/components/features/accounts/link-request-form.tsx";
import { SignOutButtons } from "@/components/features/accounts/sign-out-buttons.tsx";
import { TimeZoneForm } from "@/components/features/accounts/time-zone-form.tsx";
import { button, nameField } from "./account-form-test-kit.ts";

const DROPPED = new TypeError("Failed to fetch");
const TIME_ZONES = ["America/New_York", "Pacific/Auckland", "UTC"];

function continueForm(
  signup?: ComponentProps<typeof ContinueForm>["signup"],
): JSX.Element {
  return (
    <ContinueForm
      token="verification"
      destination={undefined}
      signup={signup}
    />
  );
}

function alert(message: string): Locator {
  return page.getByRole("alert").filter({ hasText: message });
}

describe("account forms that get no answer", () => {
  test("the time zone form keeps the zone", async () => {
    vi.mocked(setTimeZoneAction).mockRejectedValueOnce(DROPPED);
    await renderInSite(<TimeZoneForm saved="UTC" choices={TIME_ZONES} />);
    const timeZone = page.getByRole(
      ...named("combobox", t("account.timeZoneLabel")),
    );
    await chooseOption(timeZone, "Pacific/Auckland");
    await button(t("account.saveTimeZone")).click();

    await expect.element(alert(t("account.timeZoneFailed"))).toBeVisible();
    await expect.element(timeZone).toHaveValue("Pacific/Auckland");
  });

  test("the sign-in form keeps the email address", async () => {
    await renderInSite(
      <LinkRequestForm action={vi.fn().mockRejectedValue(DROPPED)} />,
    );
    const email = page.getByRole(...named("textbox", t("login.emailLabel")));
    await email.fill("mabel@example.com");
    await button(t("login.send")).click();

    await expect.element(alert(t("login.sendFailed"))).toBeVisible();
    await expect.element(email).toHaveValue("mabel@example.com");
    await expect.element(page.getByRole("status")).toBeEmptyDOMElement();
    await expect.element(button(t("login.send"))).toHaveFocus();
  });

  test("the sign-up form keeps the name", async () => {
    vi.mocked(continueSignInAction).mockRejectedValueOnce(DROPPED);
    await renderInSite(continueForm({ timeZones: TIME_ZONES }));
    await nameField().fill("Mabel");
    await button(t("linkPage.continue")).click();

    await expect.element(alert(t("linkPage.continueFailed"))).toBeVisible();
    await expect.element(nameField()).toHaveValue("Mabel");
  });

  test("the sign-in link's Continue can be pressed again", async () => {
    vi.mocked(continueSignInAction).mockRejectedValueOnce(DROPPED);
    await renderInSite(continueForm());
    await button(t("linkPage.continue")).click();

    await expect.element(alert(t("linkPage.continueFailed"))).toBeVisible();
    await expect.element(button(t("linkPage.continue"))).toBeEnabled();
    await expect.element(button(t("linkPage.continue"))).toHaveFocus();
  });

  test("the Sign out everywhere button says it failed", async () => {
    vi.mocked(signOutEverywhereAction).mockRejectedValueOnce(DROPPED);
    await renderInSite(<SignOutButtons />);
    await button(t("account.signOutEverywhere")).click();
    await page
      .getByRole("alertdialog")
      .getByRole(...named("button", t("account.signOutEverywhere")))
      .click();

    await expect.element(alert(t("account.signOutFailed"))).toBeVisible();
  });
});
