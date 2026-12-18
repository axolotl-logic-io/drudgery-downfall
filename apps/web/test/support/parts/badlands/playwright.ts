import { expect, type Locator, type Page, test } from "@playwright/test";
import { FIGHTS_COPY } from "@/shared/presentation/copy/fights.ts";
import { named } from "../../stable/named.ts";
import { click } from "../../stable/playwright.ts";

function monsterGrid(page: Page): Locator {
  return page.getByRole(...named("list", FIGHTS_COPY.monstersLabel));
}

// A card in the Badlands grid, found by the name on its face.
function monsterCard(page: Page, monster: string): Locator {
  return monsterGrid(page)
    .getByRole("listitem")
    .filter({ has: page.getByRole(...named("heading", monster)) });
}

// The decorative badge has no accessible role or name.
function cardBadge(card: Locator): Locator {
  return card.getByTestId("monster-badge");
}

// Turn a monster's card over to its stat sheet and its Fight or Flee. The
// face it hides is inert, so its controls are out of reach until then.
async function turnOverCard(page: Page, monster: string): Promise<Locator> {
  return await test.step(`Turn over the ${monster} card`, async () => {
    const card = monsterCard(page, monster);
    await click(
      card.getByRole(...named("button", FIGHTS_COPY.turnOver(monster))),
    );
    await expect(
      card.getByRole(...named("button", FIGHTS_COPY.turnFaceUp(monster))),
    ).toBeFocused();
    return card;
  });
}

export { cardBadge, monsterCard, monsterGrid, turnOverCard };
