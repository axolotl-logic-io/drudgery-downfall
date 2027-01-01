import { expect } from "@playwright/test";
import { test } from "#tests/runners/playwright/shared/fixtures.ts";
import { logIn } from "#tests/runners/playwright/shared/log-in-test-kit.ts";
import { click } from "#tests/runners/playwright/shared/stable/playwright.ts";
import { t } from "#tests/shared/site-text.ts";
import { named } from "#tests/shared/stable/named.ts";
import { CLI_APPROVAL_COOKIE, CLI_APPROVE_PATH } from "@/shared/constants/cli.ts";

test("without JavaScript, a form's own page shows a problem that belongs to no field", async ({
  account,
  newDevice,
  baseURL,
}) => {
  const device = await newDevice({ javaScriptEnabled: false });
  await device.addCookies([
    { name: CLI_APPROVAL_COOKIE, value: "scope=unsigned", url: new URL("/", baseURL).href },
  ]);
  const page = await device.newPage();
  await logIn(page, account, CLI_APPROVE_PATH, { state: "server" });

  await click(page.getByRole(...named("button", t("cli.approve"))));

  await expect(page.getByRole("alert")).toHaveText(
    `${t("cli.nothingWaiting")} ${t.markup("cli.nothingWaitingNext", { command: (chunks) => chunks })}`,
  );
});
