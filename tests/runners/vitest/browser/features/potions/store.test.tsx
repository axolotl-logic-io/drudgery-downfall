import { describe, expect, test, vi } from "vitest";
import { type Locator, page } from "vitest/browser";
import { holdAction } from "#tests/runners/vitest/browser/shared/hold-action-test-kit.ts";
import { renderInSite } from "#tests/runners/vitest/browser/shared/render-in-site-test-kit.tsx";
import { GLUTTON, GNOME } from "#tests/shared/fight-view-test-kit.ts";
import { t } from "#tests/shared/site-text.ts";
import { named } from "#tests/shared/stable/named.ts";
import { buyLureAction } from "@/actions/features/lures/lure-actions.ts";
import { buyPotionAction } from "@/actions/features/potions/potion-actions.ts";
import { MAX_HEALTH } from "@/data/features/health/health.ts";
import type { Monster, MonsterId } from "@/domain/features/fights/monsters.ts";
import type { PotionKind } from "@/domain/features/potions/potions.ts";
import { bestiaryOf } from "@/rules/features/fights/bestiary.ts";
import { potionByKind } from "@/rules/features/potions/potions.ts";
import { Store } from "@/web/features/potions/store.tsx";

const HEALING_PRICE = potionByKind("healing").price;

async function renderStore(gold: number, lures: readonly MonsterId[] = []): Promise<void> {
  await renderInSite(
    <Store
      bestiary={bestiaryOf([], lures)}
      gold={gold}
      health={MAX_HEALTH}
      potions={{ healing: 0, resurrection: 0 }}
    />,
  );
}

function buyLureButton({ name }: Monster): Locator {
  return page.getByRole(...named("button", t("store.buyLureNamed", { monster: name })));
}

function lureItem({ name }: Monster): Locator {
  return page
    .getByRole("listitem")
    .filter({ has: page.getByRole(...named("heading", t("store.lureNamed", { monster: name }))) });
}

function buyButton(kind: PotionKind): Locator {
  return page.getByRole(
    ...named("button", t("store.buyNamed", { potion: t(`potions.names.${kind}`) })),
  );
}

describe("the Buy buttons in the Store", () => {
  test("buys one potion, and ignores a second press while it saves", async () => {
    const purchase = holdAction(vi.mocked(buyPotionAction));
    await renderStore(HEALING_PRICE);

    await buyButton("healing").click();

    await expect(purchase.called).resolves.toStrictEqual([{ potion: "healing" }]);
    await expect.element(buyButton("healing")).toHaveAttribute("aria-busy", "true");

    await buyButton("healing").click({ force: true });
    purchase.answer({ kind: "saved" });

    await expect.element(page.getByText(t("store.bought.healing"))).toBeVisible();
    expect(buyPotionAction).toHaveBeenCalledTimes(1);
  });

  test("disables only the potion that costs too much, and says why", async () => {
    await renderStore(HEALING_PRICE);

    await expect.element(buyButton("healing")).toBeEnabled();
    await expect.element(buyButton("resurrection")).toBeDisabled();
    await expect
      .element(buyButton("resurrection"))
      .toHaveAccessibleDescription(t("store.tooExpensive"));
  });
});

describe("the lures in the Store", () => {
  test("buys one lure, and ignores a second press while it saves", async () => {
    const purchase = holdAction(vi.mocked(buyLureAction));
    await renderStore(GNOME.lurePrice);

    await buyLureButton(GNOME).click();

    await expect(purchase.called).resolves.toStrictEqual([{ monster: GNOME.id }]);
    await expect.element(buyLureButton(GNOME)).toHaveAttribute("aria-busy", "true");

    await buyLureButton(GNOME).click({ force: true });
    purchase.answer({ kind: "saved" });

    await expect
      .element(page.getByText(t("store.boughtLure", { monster: GNOME.name })))
      .toBeVisible();
    expect(buyLureAction).toHaveBeenCalledTimes(1);
  });

  test("says which the reader owns, with no way to buy those again", async () => {
    await renderStore(GLUTTON.lurePrice, [GNOME.id]);

    await expect.element(lureItem(GNOME).getByText(t("store.owned"))).toBeVisible();
    await expect.element(buyLureButton(GNOME)).not.toBeInTheDocument();
    await expect.element(lureItem(GLUTTON).getByText(t("store.owned"))).not.toBeInTheDocument();
    await expect.element(buyLureButton(GLUTTON)).toBeEnabled();
  });

  test("disables a lure that costs too much, and says why", async () => {
    await renderStore(GLUTTON.lurePrice - 1);

    await expect.element(buyLureButton(GNOME)).toBeEnabled();
    await expect.element(buyLureButton(GLUTTON)).toBeDisabled();
    await expect
      .element(buyLureButton(GLUTTON))
      .toHaveAccessibleDescription(t("store.tooExpensive"));
  });
});
