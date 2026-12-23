import { expect } from "@playwright/test";
import { FIGHTS_COPY } from "@/copy/features/fights/fights.ts";
import type { EssayAddress } from "@/domain/features/essays/essay-address.ts";
import { saveParagraph } from "@/server/db/features/essays/paragraph-writes.ts";
import { savePassage } from "@/server/db/features/passages/passage-writes.ts";
import { fixtureMonster } from "../support/fights-test-kit.ts";
import { test } from "../support/playwright/fixtures.ts";
import { logIn } from "../support/playwright/log-in.ts";
import { named } from "../support/stable/named.ts";
import { requireTestCondition } from "../support/test-condition.ts";
import { seedFight } from "../support/test-database/fight-test-kit.ts";
import { daysAgo, type Life, life } from "./badlands-fight-test-kit.ts";

const TROGLODYTE = fixtureMonster("troglodyte");

const MORNING = 8;
const TODAY_WORDS = 400;

async function essayFor({ account, quest }: Life): Promise<EssayAddress> {
  const essay = await savePassage(account.id, quest.id, {
    type: "essay",
    name: "Chapter 2",
  });
  requireTestCondition(
    typeof essay === "object" && "id" in essay,
    "The essay did not save",
  );
  return { questId: quest.id, essayId: essay.id };
}

async function saveWords(
  setup: Life,
  count: number,
  days: number,
): Promise<void> {
  const address = await essayFor(setup);
  const save = await saveParagraph(
    setup.account.id,
    address,
    { text: "draft ".repeat(count).trim() },
    daysAgo(setup, days, MORNING),
  );
  requireTestCondition(save.kind === "saved", "The words did not save");
}

test.describe("use_case_word_fight", () => {
  test("saved words hit the Troglodyte", async ({
    account,
    page,
    testData,
  }) => {
    const setup = await life(account, testData);
    await seedFight(account, "troglodyte", daysAgo(setup, 0, 1));
    await saveWords(setup, TODAY_WORDS, 0);

    await logIn(page, account);
    const card = page.getByRole(...named("region", TROGLODYTE.name));
    const meter = card.getByRole(
      ...named("meter", FIGHTS_COPY.meter(TROGLODYTE)),
    );
    await expect(meter).toHaveAttribute("value", "7");
    await expect(meter).toHaveAttribute("max", "15");
    await expect(card.getByText("7 / 15", { exact: true })).toBeVisible();
    await expect(
      card.getByText(
        "Deals 1 damage per 50 words below the daily goal of 350 (round up)",
        { exact: true },
      ),
    ).toBeVisible();
  });
});
