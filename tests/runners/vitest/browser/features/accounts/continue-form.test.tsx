import type { JSX } from "react";
import { hydrateRoot } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { describe, expect, test, vi } from "vitest";
import { page } from "vitest/browser";
import { holdAction } from "#tests/runners/vitest/browser/shared/hold-action-test-kit.ts";
import {
  fieldState,
  refusedField,
} from "#tests/runners/vitest/browser/shared/refused-field-test-kit.ts";
import { renderInSite } from "#tests/runners/vitest/browser/shared/render-in-site-test-kit.tsx";
import { SiteWrapper } from "#tests/runners/vitest/browser/shared/site-wrapper-test-kit.tsx";
import { retype } from "#tests/runners/vitest/browser/shared/stable/browser.ts";
import { chooseOption } from "#tests/runners/vitest/browser/shared/stable/combobox.browser.ts";
import { t } from "#tests/shared/site-text.ts";
import { named } from "#tests/shared/stable/named.ts";
import { continueSignInAction } from "@/actions/features/accounts/continue-sign-in-action.ts";
import { DEFAULT_TIME_ZONE, USER_NAME_MAX } from "@/shared/constants/accounts.ts";
import { ContinueForm } from "@/web/features/accounts/continue-form.tsx";
import { localTimeZone, timeZoneChoices } from "@/web/features/accounts/time-zone.ts";

const TIME_ZONES = timeZoneChoices();

function signUpForm(): JSX.Element {
  return (
    <ContinueForm token="verification" destination={undefined} signup={{ timeZones: TIME_ZONES }} />
  );
}

function signUpPage(): JSX.Element {
  return <SiteWrapper>{signUpForm()}</SiteWrapper>;
}

describe("the form that continues from a link", () => {
  test("sign-up offers the browser's time zone, and sends the one chosen", async () => {
    const sent = holdAction(vi.mocked(continueSignInAction));
    await renderInSite(signUpForm());
    const timeZone = page.getByRole(...named("combobox", t("account.timeZoneLabel")));

    await expect
      .element(timeZone)
      .toHaveValue((localTimeZone(TIME_ZONES) ?? DEFAULT_TIME_ZONE).replaceAll("_", " "));

    await chooseOption(timeZone, "Pacific/Auckland");
    await page.getByRole(...named("textbox", t("account.nameLabel"))).fill("Mabel");
    await page.getByRole(...named("button", t("linkPage.continue"))).click();
    const [form] = await sent.called;

    expect(form.get("timeZone")).toBe("Pacific/Auckland");

    sent.answer({ kind: "problem", text: t("linkPage.continueFailed") });
  });

  test("a name over the limit stays in the field, which says how to fix it", async () => {
    const long = "f".repeat(USER_NAME_MAX + 1);
    vi.mocked(continueSignInAction).mockResolvedValueOnce({
      kind: "problem",
      text: t("account.nameProblems.too-long", { max: USER_NAME_MAX }),
      field: "name",
    });
    await renderInSite(signUpForm());
    const name = page.getByRole(...named("textbox", t("account.nameLabel")));

    await expect
      .element(name)
      .toHaveAccessibleDescription(t("forms.characterLimit", { max: USER_NAME_MAX }));
    await retype(name, long);
    await page.getByRole(...named("button", t("linkPage.continue"))).click();

    await expect
      .poll(() => fieldState(name))
      .toStrictEqual(
        refusedField(
          long,
          `${t("forms.characterLimit", { max: USER_NAME_MAX })} ${t("account.nameProblems.too-long", { max: USER_NAME_MAX })}`,
        ),
      );
  });

  test.for([
    {
      answer: "a refused name",
      reply: (): ReturnType<typeof continueSignInAction> =>
        Promise.resolve({
          kind: "problem",
          text: t("account.nameProblems.multi-line"),
          field: "name",
        }),
      message: t("account.nameProblems.multi-line"),
    },
    {
      answer: "a link that no longer works",
      reply: (): ReturnType<typeof continueSignInAction> =>
        Promise.resolve({ kind: "problem", text: t("linkPage.expiredSignIn") }),
      message: t("linkPage.expiredSignIn"),
    },
    {
      answer: "no answer",
      reply: (): ReturnType<typeof continueSignInAction> =>
        Promise.reject(new TypeError("Failed to fetch")),
      message: t("linkPage.continueFailed"),
    },
  ])("a form sent before hydration shows $answer after it", async ({ reply, message }) => {
    vi.mocked(continueSignInAction).mockImplementationOnce(reply);
    const container = document.createElement("div");
    container.append(document.createRange().createContextualFragment(renderToString(signUpPage())));
    document.body.append(container);
    await page.getByRole(...named("textbox", t("account.nameLabel"))).fill("Mabel");
    await page.getByRole(...named("button", t("linkPage.continue"))).click();

    expect(continueSignInAction).not.toHaveBeenCalled();

    const root = hydrateRoot(container, signUpPage());
    try {
      await expect.element(page.getByText(message)).toBeVisible();
    } finally {
      root.unmount();
      container.remove();
    }
  });
});
