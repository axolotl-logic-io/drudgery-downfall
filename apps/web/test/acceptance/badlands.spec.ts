// Issues #1443 and #1474, one acceptance test per scenario, through the built site.
import { expect, type Locator, type Page } from "@playwright/test";
import { eq } from "drizzle-orm";
import sharp from "sharp";
import { getDb } from "@/server/infrastructure/db/client.ts";
import { users } from "@/server/infrastructure/db/tables/users.ts";
import { recordEvents } from "@/server/writes/experience/experience-store.ts";
import type { User } from "@/shared/contracts/accounts/user.ts";
import { FIGHTS_COPY } from "@/shared/presentation/copy/fights.ts";
import { SITE_PANEL_COPY } from "@/shared/presentation/copy/site.ts";
import { GHOUL, SKELETON } from "../support/fights-test-kit.ts";
import {
  cardBadge,
  monsterCard,
  monsterGrid,
  turnOverCard,
} from "../support/parts/badlands/playwright.ts";
import { fightPortrait } from "../support/parts/fight-card/playwright.ts";
import { test } from "../support/playwright/fixtures.ts";
import { logIn } from "../support/playwright/log-in.ts";
import { containing, named } from "../support/stable/named.ts";
import {
  boxOf,
  click,
  focus,
  tabForward,
} from "../support/stable/playwright.ts";
import {
  checkOffAt,
  taskIdentity,
} from "../support/test-database/check-off-test-kit.ts";
import type { TestData } from "../support/test-database/data-test-kit.ts";
import { seedFight } from "../support/test-database/fight-test-kit.ts";
import {
  daysAgo,
  type Life,
  life,
  seedWounds,
} from "./badlands-fight-test-kit.ts";

const EXTRA_ADDITIONS = 44;
const ADDITIONS_WHEN_DEFEATED = 48;
const MORNING = 8;
const UNLOCK_LABELS = [
  "Circle 6",
  "Circle 11",
  "Circle 16",
  "Circle 21",
  "Circle 26",
];
const CARD_EDGE_INSET = 12;
const TRADING_CARD_HEIGHT_TO_WIDTH = 1.4;
const ILLUSTRATION_GREEN_MIN = 200;
const PORTRAIT_CORNER_INSET = 8;
const PORTRAIT_BACKGROUND_GREEN_MAX = 145;
const CIRCLE_LABEL = /^Circle \d+$/u;
const HIT_POINTS_LABEL = /^Hit points\b/u;
const SPRINT_BADGE_IMAGE = /\/monsters\/sprint\.svg/u;
const FIRST_SLAYING = 24;
const SECOND_SLAYING = 22;
const SLAYING_DAYS = [FIRST_SLAYING, SECOND_SLAYING] as const;
const MISSES_BEFORE_FIGHT = 17;
const MISSES_TO_DEFEAT = 25;
const PHONE = { width: 390, height: 844 };

async function prepare(
  account: User,
  data: TestData,
  defeated = false,
): Promise<Life> {
  const setup = await life(account, data);
  const { quest, timeZone } = setup;
  let additions = EXTRA_ADDITIONS;
  let misses = MISSES_BEFORE_FIGHT;
  if (defeated) {
    misses = MISSES_TO_DEFEAT;
    additions = ADDITIONS_WHEN_DEFEATED;
  }
  await seedWounds(setup, misses);
  if (!defeated) {
    const completed = await data.task(quest, "Completed task");
    await checkOffAt(account, quest, taskIdentity(completed), {
      at: daysAgo(setup, 1, MORNING),
      timeZone,
    });
  }
  await getDb().transaction((tx) =>
    recordEvents(
      tx,
      { user: account.id, questId: quest.id },
      "adding",
      Array.from({ length: additions }, () => crypto.randomUUID()),
    ),
  );
  return setup;
}

function choose(page: Page, monster: string): Locator {
  return monsterGrid(page).getByRole(
    ...named("button", FIGHTS_COPY.fightMonster(monster)),
  );
}

// A face-down back is inert, so Tab from the card's face skips the back's
// buttons, which follow it in the page.
async function expectBackOutOfReach(
  page: Page,
  turnOver: Locator,
): Promise<void> {
  await tabForward(page);
  await expect(turnOver).not.toBeFocused();
  await expect(
    page.getByRole(...named("button", FIGHTS_COPY.turnFaceUp(SKELETON.name))),
  ).not.toBeFocused();
  await expect(choose(page, SKELETON.name)).not.toBeFocused();
}

function fightButtons(page: Page): Locator {
  return monsterGrid(page).getByRole(...named("button", containing("Fight ")));
}

test.describe("use_case_home_streaks", () => {
  test("on Home, the ribbon links to the Badlands and shows no Fight card before the first fight", {
    tag: "@discoverability",
  }, async ({ account, page, testData }) => {
    await life(account, testData);
    await getDb()
      .update(users)
      .set({ homePins: [] })
      .where(eq(users.id, account.id));
    await logIn(page, account);
    const link = page
      .getByRole(...named("navigation", SITE_PANEL_COPY.placesLabel))
      .getByRole(...named("link", FIGHTS_COPY.badlands));
    await expect(link).toHaveAttribute("href", "/badlands");
    await expect(
      page.getByRole(...named("heading", FIGHTS_COPY.heading)),
    ).toHaveCount(0);
    await expect(
      page.getByText(FIGHTS_COPY.choose, { exact: true }),
    ).toHaveCount(0);
  });
});

test.describe("use_case_badlands_fight", () => {
  test("after a fight, Home shows its result with a way to fight again", {
    tag: "@feedback-recovery",
  }, async ({ account, page, testData }) => {
    await prepare(account, testData);
    await logIn(page, account);
    const card = page.getByRole(...named("region", GHOUL.name));
    await expect(
      card.getByText(FIGHTS_COPY.outcome.fled, { exact: true }),
    ).toBeVisible();
    await expect(
      card.getByText(FIGHTS_COPY.result("fled", GHOUL.name)),
    ).toBeVisible();
    await click(card.getByRole(...named("link", FIGHTS_COPY.choose)));
    await expect(monsterGrid(page)).toBeVisible();
  });

  test("the Fight card appears on Home during a Badlands fight", {
    tag: "@webkit",
  }, async ({ account, page, testData }) => {
    const setup = await life(account, testData);
    await seedFight(account, GHOUL.id, daysAgo(setup, 0, 1));
    await logIn(page, account);
    const card = page.getByRole(...named("region", GHOUL.name));
    const [desktopCard, attack] = await Promise.all([
      boxOf(card),
      boxOf(
        card.getByText("Deals 4 damage per missed recurring task", {
          exact: true,
        }),
      ),
    ]);
    expect(
      desktopCard.y + desktopCard.height - attack.y - attack.height,
    ).toBeLessThan(24);
    const flee = card.getByRole(...named("button", FIGHTS_COPY.flee));
    const artwork = fightPortrait(card);
    const [desktopPortrait, desktopFlee] = await Promise.all([
      boxOf(artwork),
      boxOf(flee),
    ]);
    expect(
      (desktopPortrait.height + desktopFlee.height) / desktopFlee.width,
    ).toBeCloseTo(TRADING_CARD_HEIGHT_TO_WIDTH);
    const bottomBorder = await card.evaluate((element) =>
      Number.parseFloat(getComputedStyle(element).borderBottomWidth),
    );
    expect(desktopFlee.y + desktopFlee.height + bottomBorder).toBeCloseTo(
      desktopCard.y + desktopCard.height,
    );

    await page.setViewportSize({ width: 320, height: PHONE.height });
    const screenshot = await card.screenshot({ scale: "css" });
    const {
      data,
      info: { width },
    } = await sharp(screenshot)
      .extractChannel("green")
      .raw()
      .toBuffer({ resolveWithObject: true });
    expect(
      data.at(PORTRAIT_CORNER_INSET * width + PORTRAIT_CORNER_INSET),
    ).toBeLessThan(PORTRAIT_BACKGROUND_GREEN_MAX);
    const [name, fightLabel] = await Promise.all([
      boxOf(card.getByRole(...named("heading", GHOUL.name))),
      boxOf(card.getByText(FIGHTS_COPY.heading, { exact: true })),
    ]);
    expect(fightLabel.y).toBeGreaterThanOrEqual(name.y + name.height);
    const [label, meter, count] = await Promise.all([
      boxOf(card.getByText(HIT_POINTS_LABEL)),
      boxOf(card.getByRole(...named("meter", FIGHTS_COPY.meter(GHOUL)))),
      boxOf(card.getByText("9 / 9", { exact: true })),
    ]);
    expect(meter.x).toBeGreaterThan(label.x + label.width);
    expect(count.x).toBeGreaterThan(meter.x + meter.width);
    expect(meter.y).toBeGreaterThanOrEqual(Math.max(label.y, count.y));
    expect(meter.y + meter.height).toBeLessThanOrEqual(
      Math.min(label.y + label.height, count.y + count.height),
    );
    await expect(
      card.getByText("Recurring task check-offs", { exact: true }),
    ).toBeVisible();
    await expect(flee).toBeEnabled();
    const [portrait, fleeButton] = await Promise.all([
      boxOf(artwork),
      boxOf(flee),
    ]);
    expect(fleeButton.y).toBeCloseTo(portrait.y + portrait.height);
    expect(fleeButton.x).toBe(portrait.x);
    expect(fleeButton.width).toBe(portrait.width);
    expect((portrait.height + fleeButton.height) / portrait.width).toBeCloseTo(
      TRADING_CARD_HEIGHT_TO_WIDTH,
    );
    const border = await flee.evaluate(
      (button) => getComputedStyle(button).borderLeft,
    );
    await expect(artwork).toHaveCSS("border-left", border);
  });

  test("unlocked and locked monsters share a grid, and an unlocked card turns over to its details", {
    tag: ["@discoverability", "@keyboard-focus", "@webkit"],
  }, async ({ account, page, testData }) => {
    await prepare(account, testData);
    await logIn(page, account, "/badlands");
    await expect(
      page.getByRole(...named("heading", FIGHTS_COPY.monstersLabel)),
    ).toHaveCount(0);
    const cards = monsterGrid(page).getByRole("listitem");
    await expect(cards.getByRole("heading")).toHaveText([
      SKELETON.name,
      ...UNLOCK_LABELS.map(() => FIGHTS_COPY.locked),
    ]);
    const skeleton = monsterCard(page, SKELETON.name);
    const turnOver = skeleton.getByRole(
      ...named("button", FIGHTS_COPY.turnOver(SKELETON.name)),
    );
    const turnFaceUp = skeleton.getByRole(
      ...named("button", FIGHTS_COPY.turnFaceUp(SKELETON.name)),
    );
    // Face up, the card shows its badge, its artwork and its name.
    await expect(turnOver).toHaveAttribute("aria-expanded", "false");
    const badge = cardBadge(skeleton);
    await expect(badge).toBeVisible();
    await expect(badge).toHaveCSS("mask-image", SPRINT_BADGE_IMAGE);
    await focus(turnOver);
    await expectBackOutOfReach(page, turnOver);
    const [cardBounds, nameBounds] = await Promise.all([
      boxOf(turnOver),
      boxOf(skeleton.getByRole(...named("heading", SKELETON.name))),
    ]);
    expect(cardBounds.height / cardBounds.width).toBeCloseTo(
      TRADING_CARD_HEIGHT_TO_WIDTH,
    );
    expect(nameBounds.y).toBeGreaterThan(cardBounds.y + cardBounds.height / 2);
    const screenshot = await turnOver.screenshot({ scale: "css" });
    const portrait = await sharp(screenshot)
      .extract({
        left: CARD_EDGE_INSET,
        top: CARD_EDGE_INSET,
        width: Math.floor(cardBounds.width) - 2 * CARD_EDGE_INSET,
        height: Math.floor(nameBounds.y - cardBounds.y) - CARD_EDGE_INSET,
      })
      .toBuffer();
    const {
      channels: [, green],
    } = await sharp(portrait).stats();
    expect(green?.max).toBeGreaterThan(ILLUSTRATION_GREEN_MIN);

    await turnOverCard(page, SKELETON.name);
    await expect(fightButtons(page)).toHaveCount(1);
    const fightButton = choose(page, SKELETON.name);
    await expect(fightButton).toBeEnabled();
    await expect(skeleton.getByText("6", { exact: true })).toBeVisible();
    const [hitPoints, weakness] = await Promise.all([
      boxOf(skeleton.getByText(FIGHTS_COPY.hitPointsLabel, { exact: true })),
      boxOf(skeleton.getByText(FIGHTS_COPY.weakAgainstLabel, { exact: true })),
    ]);
    expect(hitPoints.y).toBeLessThan(weakness.y);
    await expect(
      skeleton.getByText("Any check-off", { exact: true }),
    ).toBeVisible();
    await expect(
      skeleton.getByText(FIGHTS_COPY.attackLabel, { exact: true }),
    ).toBeVisible();
    await expect(
      skeleton.getByText("Deals 7 damage at midnight", { exact: true }),
    ).toBeVisible();
    // The whole back is one button that turns the card face up again.
    const back = await boxOf(turnFaceUp);
    expect(back.width).toBeCloseTo(cardBounds.width, 0);
    expect(back.height).toBeCloseTo(cardBounds.height, 0);
    await click(turnFaceUp);
    await expect(turnOver).toBeFocused();
    await expect(turnOver).toHaveAttribute("aria-expanded", "false");
    await expectBackOutOfReach(page, turnOver);

    const locked = cards.filter({
      has: page.getByRole(...named("heading", FIGHTS_COPY.locked)),
    });
    const [unlockedPlace, lockedPlace] = await Promise.all([
      boxOf(skeleton),
      boxOf(
        locked.filter({ has: page.getByText("Circle 6", { exact: true }) }),
      ),
    ]);
    expect(lockedPlace.width).toBeCloseTo(unlockedPlace.width, 0);
    expect(lockedPlace.height).toBeCloseTo(unlockedPlace.height, 0);
    await expect(locked.getByText(CIRCLE_LABEL)).toHaveText(UNLOCK_LABELS);
    await expect(
      locked.getByText(FIGHTS_COPY.lockedBadge, { exact: true }),
    ).toHaveText(UNLOCK_LABELS.map(() => FIGHTS_COPY.lockedBadge));
    await expect(locked.getByText(FIGHTS_COPY.weakAgainstLabel)).toHaveCount(0);
    await expect(locked.getByRole("button")).toHaveCount(0);
  });

  test("the Badlands credits the monster art", {
    tag: "@discoverability",
  }, async ({ account, page, testData }) => {
    await prepare(account, testData);
    await logIn(page, account, "/badlands");
    await expect(
      page.getByText("Monster art by Lorc, from game-icons.net, CC BY 3.0"),
    ).toBeVisible();
    await expect(
      page.getByRole(...named("link", FIGHTS_COPY.artLicense)),
    ).toHaveAttribute("href", "/licenses/monster-art.txt");
  });

  test("starting a Badlands fight from the Badlands", {
    tag: "@keyboard-focus",
  }, async ({ account, page, testData }) => {
    await prepare(account, testData);
    await logIn(page, account, "/badlands");
    const skeleton = await turnOverCard(page, SKELETON.name);
    await click(choose(page, SKELETON.name));
    const currentFight = page.getByRole(
      ...named("link", FIGHTS_COPY.fightOnHome),
    );
    await expect(currentFight).toBeFocused();
    await expect(
      page.getByText(FIGHTS_COPY.finishFight(SKELETON.name)),
    ).toBeVisible();
    // The card turns face up, sealed as the fight in progress, with the
    // monster's meter.
    await expect(
      skeleton.getByRole(
        ...named("button", FIGHTS_COPY.turnOver(SKELETON.name)),
      ),
    ).toHaveAttribute("aria-expanded", "false");
    await expect(
      skeleton.getByText(FIGHTS_COPY.fightingLabel, { exact: true }),
    ).toBeVisible();
    await expect(
      skeleton.getByRole(...named("meter", FIGHTS_COPY.meter(SKELETON))),
    ).toHaveAttribute("value", String(SKELETON.hitPoints));
    await expect(fightButtons(page)).toHaveCount(0);
    await click(currentFight);
    await expect(
      page
        .getByRole(...named("region", SKELETON.name))
        .getByRole(...named("meter", FIGHTS_COPY.meter(SKELETON))),
    ).toHaveAttribute("value", String(SKELETON.hitPoints));
  });

  test("the Badlands says why a fight can't start", {
    tag: "@feedback-recovery",
  }, async ({ account, page, testData }) => {
    await prepare(account, testData, true);
    await logIn(page, account, "/badlands");
    await expect(page.getByText(FIGHTS_COPY.noHealth)).toBeVisible();
    await turnOverCard(page, SKELETON.name);
    await expect(fightButtons(page)).toHaveCount(0);
  });
});

test.describe("use_case_bestiary", () => {
  test("a tile shows how many times the user has slain a monster", async ({
    account,
    page,
    testData,
  }) => {
    const setup = await prepare(account, testData);
    await Promise.all(
      SLAYING_DAYS.map((day) =>
        seedFight(account, SKELETON.id, daysAgo(setup, day), {
          slainAt: daysAgo(setup, day, MORNING),
        }),
      ),
    );
    await logIn(page, account, "/badlands");
    const skeleton = await turnOverCard(page, SKELETON.name);
    await expect(skeleton.getByText("Slain 2", { exact: true })).toBeVisible();
  });
});

test.describe("use_case_flee", () => {
  test("fleeing on Home makes another fight available in the Badlands", {
    tag: "@feedback-recovery",
  }, async ({ account, page, testData }) => {
    const setup = await prepare(account, testData);
    await seedFight(account, GHOUL.id, daysAgo(setup, 0, 1));
    await logIn(page, account, "/badlands");
    await click(page.getByRole(...named("link", FIGHTS_COPY.fightOnHome)));
    await click(page.getByRole(...named("button", FIGHTS_COPY.flee)));
    await click(page.getByRole(...named("link", FIGHTS_COPY.badlands)));
    await turnOverCard(page, SKELETON.name);
    await expect(choose(page, SKELETON.name)).toBeEnabled();
    await expect(fightButtons(page)).toHaveCount(1);
  });

  test("fleeing from the fought monster's card in the Badlands makes another fight available", {
    tag: ["@feedback-recovery", "@keyboard-focus"],
  }, async ({ account, page, testData }) => {
    const setup = await prepare(account, testData);
    await seedFight(account, SKELETON.id, daysAgo(setup, 0, 1));
    await logIn(page, account, "/badlands");
    const skeleton = monsterCard(page, SKELETON.name);
    const fighting = skeleton.getByText(FIGHTS_COPY.fightingLabel, {
      exact: true,
    });
    await expect(fighting).toBeVisible();
    await expect(
      skeleton.getByRole(...named("meter", FIGHTS_COPY.meter(SKELETON))),
    ).toHaveAttribute("max", String(SKELETON.hitPoints));
    await turnOverCard(page, SKELETON.name);
    await click(skeleton.getByRole(...named("button", FIGHTS_COPY.flee)));
    await expect(
      skeleton.getByRole(
        ...named("button", FIGHTS_COPY.turnFaceUp(SKELETON.name)),
      ),
    ).toBeFocused();
    await expect(
      page.getByText(FIGHTS_COPY.fled(SKELETON.name), { exact: true }),
    ).toBeVisible();
    await expect(fighting).toHaveCount(0);
    await expect(choose(page, SKELETON.name)).toBeEnabled();
  });
});
