import type { Locator, Page } from "@playwright/test";
import { FIGHTS_COPY } from "@/shared/presentation/copy/fights.ts";
import { named } from "../../stable/named.ts";

function monsterGrid(page: Page): Locator {
  return page.getByRole(...named("list", FIGHTS_COPY.monstersLabel));
}

// A card in the Badlands grid, found by the name on its face.
function monsterCard(page: Page, monster: string): Locator {
  return monsterGrid(page)
    .getByRole("listitem")
    .filter({ has: page.getByRole(...named("heading", monster)) });
}

export { monsterCard, monsterGrid };
