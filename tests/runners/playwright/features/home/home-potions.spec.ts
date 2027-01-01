import { expect, type Locator, type Page } from "@playwright/test";
import { eq } from "drizzle-orm";
import { test } from "#tests/runners/playwright/shared/fixtures.ts";
import { logIn } from "#tests/runners/playwright/shared/log-in-test-kit.ts";
import { click } from "#tests/runners/playwright/shared/stable/playwright.ts";
import { GNOME } from "#tests/shared/fight-view-test-kit.ts";
import { t } from "#tests/shared/site-text.ts";
import { named } from "#tests/shared/stable/named.ts";
import { aMinuteAgo, daysFromNow } from "#tests/shared/test-database/days-from-now-test-kit.ts";
import { seedFight } from "#tests/shared/test-database/stored-fight-test-kit.ts";
import { MAX_HEALTH } from "@/data/features/health/health.ts";
import { SKIRMISH_WIDGET } from "@/domain/features/skirmishes/skirmish-pins.ts";
import { potionByKind } from "@/rules/features/potions/potions.ts";
import { potions } from "@/server/shared/db/tables/potions.ts";
import { users } from "@/server/shared/db/tables/users.ts";

function vitals(page: Page): Locator {
  return page
    .getByRole(...named("region", t("home.pinned")))
    .getByRole(...named("region", t("home.widgets.vitals.name")));
}

function health(page: Page): Locator {
  return vitals(page).getByRole(...named("meter", t("health.health")));
}

test("a potion used on Home during a fight heals at once, and the Fight page agrees", async ({
  account,
  database,
  page,
}) => {
  const { kind, price } = potionByKind("healing");
  await seedFight(account, GNOME.id, daysFromNow(-1));
  await database
    .insert(potions)
    .values({ ownerId: account.id, kind, price, boughtAt: aMinuteAgo() });
  await database
    .update(users)
    .set({ skirmishPins: SKIRMISH_WIDGET.options.map((id, row) => ({ id, row })) })
    .where(eq(users.id, account.id));
  await logIn(page, account);

  await expect(health(page)).toHaveAttribute("value", String(MAX_HEALTH - GNOME.bite));

  const use = vitals(page).getByRole(
    ...named("button", t("potions.useNamed", { potion: t("potions.names.healing") })),
  );
  await click(use);

  await expect(page.getByText(t("potions.used.healing"))).toBeVisible();
  await expect(health(page)).toHaveAttribute("value", String(MAX_HEALTH));
  await expect(use).toBeDisabled();

  await click(page.getByRole(...named("link", t("skirmish.return"))));

  await expect(page).toHaveURL("/fight");
  await expect(health(page)).toHaveAttribute("value", String(MAX_HEALTH));
  await expect(
    page.getByText(
      t("skirmish.log.drank", {
        fighter: t("skirmish.you"),
        potion: "healing",
        restored: GNOME.bite,
      }),
    ),
  ).toBeVisible();
});
