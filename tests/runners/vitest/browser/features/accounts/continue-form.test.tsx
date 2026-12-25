import type { JSX } from "react";
import { hydrateRoot } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { describe, expect, test, vi } from "vitest";
import { page } from "vitest/browser";
import { render } from "vitest-browser-react";
import { holdAction } from "#tests/runners/vitest/browser/shared/hold-action-test-kit.ts";
import { retype } from "#tests/runners/vitest/browser/shared/stable/browser.ts";
import { chooseOption } from "#tests/runners/vitest/browser/shared/stable/combobox.browser.ts";
import { named } from "#tests/shared/stable/named.ts";
import { ContinueForm } from "@/components/features/accounts/continue-form.tsx";
import {
  localTimeZone,
  timeZoneChoices,
} from "@/components/features/accounts/time-zone.ts";
import {
  DEFAULT_TIME_ZONE,
  USER_NAME_MAX,
} from "@/constants/features/accounts/accounts.ts";
import { ACCOUNT_COPY } from "@/copy/features/accounts/account.ts";
import { LINK_PAGE_COPY } from "@/copy/features/accounts/login.ts";
import type { FormState } from "@/domain/shared/form-state.ts";
import { continueSignInAction } from "./account-actions-test-kit.ts";

vi.mock(
  import("@/actions/features/accounts/continue-sign-in-action.ts"),
  () => import("./account-actions-test-kit.ts"),
);

const TIME_ZONES = timeZoneChoices();

function signUpForm(): JSX.Element {
  return (
    <ContinueForm
      token="verification"
      destination={undefined}
      signup={true}
      timeZones={TIME_ZONES}
    />
  );
}

describe("the form that continues from a link", () => {
  test("sign-up offers the browser's time zone, and sends the one chosen", async () => {
    const sent = holdAction(continueSignInAction);
    await render(signUpForm());
    const timeZone = page.getByRole(
      ...named("combobox", ACCOUNT_COPY.timeZoneLabel),
    );

    await expect
      .element(timeZone)
      .toHaveValue(
        (localTimeZone(TIME_ZONES) ?? DEFAULT_TIME_ZONE).replaceAll("_", " "),
      );

    await chooseOption(timeZone, "Pacific/Auckland");
    await page
      .getByRole(...named("textbox", ACCOUNT_COPY.nameLabel))
      .fill("Mabel");
    await page.getByRole(...named("button", LINK_PAGE_COPY.continue)).click();
    const [form] = await sent.called;

    expect(form.get("timeZone")).toBe("Pacific/Auckland");

    sent.answer({ kind: "idle" });
  });

  test("a name over the limit stays in the field, which says how to fix it", async () => {
    const long = "f".repeat(USER_NAME_MAX + 1);
    continueSignInAction.mockResolvedValueOnce({
      kind: "invalid",
      message: ACCOUNT_COPY.nameProblems["too-long"],
    });
    await render(signUpForm());
    const name = page.getByRole(...named("textbox", ACCOUNT_COPY.nameLabel));

    await expect
      .element(name)
      .toHaveAccessibleDescription(ACCOUNT_COPY.nameLimit);
    await retype(name, long);
    await page.getByRole(...named("button", LINK_PAGE_COPY.continue)).click();

    await expect.element(name).toHaveFocus();
    await expect
      .element(name)
      .toHaveAccessibleDescription(
        `${ACCOUNT_COPY.nameLimit} ${ACCOUNT_COPY.nameProblems["too-long"]}`,
      );
    await expect.element(name).toHaveValue(long);
  });

  test.for([
    {
      answer: "a refused name",
      reply: (): Promise<FormState<never, "invalid" | "error">> =>
        Promise.resolve({
          kind: "invalid",
          message: ACCOUNT_COPY.nameProblems["multi-line"],
        }),
      message: ACCOUNT_COPY.nameProblems["multi-line"],
    },
    {
      answer: "no answer",
      reply: (): Promise<FormState<never, "invalid" | "error">> =>
        Promise.reject(new TypeError("Failed to fetch")),
      message: LINK_PAGE_COPY.continueFailed,
    },
  ])(
    "a form sent before hydration shows $answer after it",
    async ({ reply, message }) => {
      continueSignInAction.mockImplementationOnce(reply);
      const container = document.createElement("div");
      // A fragment's scripts run, unlike innerHTML's. React's holds the form.
      container.append(
        document
          .createRange()
          .createContextualFragment(renderToString(signUpForm())),
      );
      document.body.append(container);
      await page
        .getByRole(...named("textbox", ACCOUNT_COPY.nameLabel))
        .fill("Mabel");
      await page.getByRole(...named("button", LINK_PAGE_COPY.continue)).click();

      expect(continueSignInAction).not.toHaveBeenCalled();

      const root = hydrateRoot(container, signUpForm());
      try {
        await expect.element(page.getByText(message)).toBeVisible();
      } finally {
        root.unmount();
        container.remove();
      }
    },
  );
});
