import { describe, expect, test, vi } from "vitest";
import { type Locator, page } from "vitest/browser";
import { holdAction } from "#tests/runners/vitest/browser/shared/hold-action-test-kit.ts";
import { renderInSite } from "#tests/runners/vitest/browser/shared/render-in-site-test-kit.tsx";
import { t } from "#tests/shared/site-text.ts";
import { named } from "#tests/shared/stable/named.ts";
import { buyPotionAction } from "@/actions/features/potions/potion-actions.ts";
import { MAX_HEALTH } from "@/data/features/health/health.ts";
import type { PotionKind } from "@/domain/features/potions/potions.ts";
import { potionByKind } from "@/rules/features/potions/potions.ts";
import { Store } from "@/web/features/potions/store.tsx";

const HEALING_PRICE = potionByKind("healing").price;

async function renderStore(gold: number): Promise<void> {
  await renderInSite(
    <Store
      gold={gold}
      health={MAX_HEALTH}
      potions={{ healing: 0, resurrection: 0 }}
      skirmishCode={undefined}
    />,
  );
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
