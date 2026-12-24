import { describe, expect, test, vi } from "vitest";
import { page } from "vitest/browser";
import { render } from "vitest-browser-react";
import type { continueSignInAction } from "@/actions/features/accounts/continue-sign-in-action.ts";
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
import { holdAction } from "../../../../support/hold-action-test-kit.ts";
import { retype } from "../../../../support/stable/browser.ts";
import { chooseOption } from "../../../../support/stable/combobox.browser.ts";
import { named } from "../../../../support/stable/named.ts";

const actions = vi.hoisted(() => ({
  continueSignInAction: vi.fn<typeof continueSignInAction>(),
}));
vi.mock(
  import("@/actions/features/accounts/continue-sign-in-action.ts"),
  () => actions,
);

const TIME_ZONES = timeZoneChoices();

describe("sign-in continuation", () => {
  test("sign-up offers the browser's time zone, and sends the one chosen", async () => {
    const sent = holdAction(actions.continueSignInAction);
    await render(
      <ContinueForm
        token="verification"
        destination={undefined}
        signup={true}
        timeZones={TIME_ZONES}
      />,
    );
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
    actions.continueSignInAction.mockResolvedValueOnce({
      kind: "invalid",
      message: ACCOUNT_COPY.nameProblems["too-long"],
    });
    await render(
      <ContinueForm
        token="verification"
        destination={undefined}
        signup={true}
        timeZones={TIME_ZONES}
      />,
    );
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
});
