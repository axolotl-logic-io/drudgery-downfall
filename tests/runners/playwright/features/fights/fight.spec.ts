import { expect, type Locator, type Page } from "@playwright/test";
import { test } from "#tests/runners/playwright/shared/fixtures.ts";
import { logIn } from "#tests/runners/playwright/shared/log-in-test-kit.ts";
import { fightPanel } from "#tests/runners/playwright/shared/parts/fight-panel/playwright.ts";
import { sitePanel } from "#tests/runners/playwright/shared/parts/site-panel/playwright.ts";
import { timerPanel } from "#tests/runners/playwright/shared/parts/timer-panel/playwright.ts";
import { click, press, revisit } from "#tests/runners/playwright/shared/stable/playwright.ts";
import { requireTestCondition } from "#tests/shared/condition-test-kit.ts";
import { GNOME } from "#tests/shared/fight-view-test-kit.ts";
import { t } from "#tests/shared/site-text.ts";
import { named } from "#tests/shared/stable/named.ts";
import { seedFight } from "#tests/shared/test-database/stored-fight-test-kit.ts";
import { giveLure } from "#tests/shared/test-database/stored-lure-test-kit.ts";
import { checkOffDamage } from "@/rules/features/fights/monsters.ts";
import { startSkirmish } from "@/server/features/skirmishes/skirmish-writes.ts";
import { FIGHT_MODES } from "@/shared/constants/fights.ts";
import { SKIRMISH_DURATIONS } from "@/shared/constants/skirmishes.ts";
import { MS_PER_HOUR } from "@/shared/constants/time.ts";
import { DEFAULT_DURATIONS } from "@/shared/constants/timer.ts";
import { skirmishPath, startFightPath } from "@/shared/features/skirmishes/skirmish-path.ts";

function hitPoints(page: Page): Locator {
  return page.getByRole(...named("meter", t("fights.meter", { monster: GNOME.name })));
}

async function expectFightTrail(page: Page): Promise<void> {
  await expect(page).toHaveURL("/fight");
  await expect(
    page.getByRole(...named("region", t("site.breadcrumbs"))).getByRole("heading", { level: 1 }),
  ).toHaveText(t("fights.heading"));
  await expect(
    page.getByRole(...named("navigation", t("site.breadcrumbs"))).getByRole("link"),
  ).toHaveText([t("home.heading")]);
}

function nextBreak(minutes: number): string {
  return t("timer.nextWithMinutes", {
    label: t("timer.next", { phase: t("timer.phases.break") }),
    minutes,
  });
}

/** Starts a timer of the usual lengths, which a live fight's differ from. */
async function startOwnTimer(page: Page): Promise<void> {
  const panel = await timerPanel.open(page);
  await click(panel.getByRole(...named("button", t("timer.start"))));
  await expect(panel.getByText(nextBreak(DEFAULT_DURATIONS.breakMinutes))).toBeVisible();
  await press(page, "Escape");
  await expect(panel).toBeHidden();
}

async function expectFightTimer(panel: Locator): Promise<void> {
  await expect(panel.getByText(nextBreak(SKIRMISH_DURATIONS.breakMinutes))).toBeVisible();
  await expect(panel.getByText(t("timer.followsFight"))).toBeVisible();
  await expect(panel.getByRole(...named("button", t("timer.stop")))).toHaveCount(0);
}

test.describe("the site's timer", () => {
  test("switches to a live fight's when its host starts the fight", async ({
    account,
    page,
    testData,
  }) => {
    await giveLure(account.id, GNOME.id);
    await testData.task(await testData.goal(), "Water the plants");
    await logIn(page, account, startFightPath("live", GNOME.id));
    await startOwnTimer(page);

    await click(page.getByRole(...named("button", t("skirmish.start"))));

    await expect(hitPoints(page)).toBeVisible();
    await expect(timerPanel.trigger(page)).toHaveCount(0);
    const panel = await fightPanel.open(page);
    await fightPanel.show(panel, "timer");
    await expectFightTimer(panel);
  });

  test("switches to a live fight's when someone joins it", async ({
    account,
    otherAccount,
    page,
    testData,
  }) => {
    await giveLure(account.id, GNOME.id);
    await testData.task(await testData.goal(), "Water the plants");
    const started = await startSkirmish(account.id, {
      monster: GNOME.id,
      timer: SKIRMISH_DURATIONS,
    });
    requireTestCondition(started.kind === "saved", "The fight did not start");
    await logIn(page, otherAccount, skirmishPath(started.code));
    await startOwnTimer(page);

    await click(page.getByRole(...named("button", t("skirmish.join"))));

    await expect(page.getByRole(...named("button", t("fights.flee")))).toBeVisible();
    await expectFightTimer(await timerPanel.open(page));
  });
});

test.describe("the Badlands page", () => {
  for (const mode of FIGHT_MODES) {
    test(`a ${mode} fight takes the place of the choices until it ends`, async ({
      account,
      page,
      testData,
    }) => {
      await giveLure(account.id, GNOME.id);
      await testData.task(await testData.goal(), "Water the plants");
      await logIn(page, account, "/fight");
      await expectFightTrail(page);
      await click(page.getByRole(...named("link", t("fights.chooseMonsterFor", { mode }))));
      await click(
        page.getByRole(...named("link", t("fights.fightMonster", { monster: GNOME.name }))),
      );
      await click(page.getByRole(...named("button", t("skirmish.start"))));

      await expectFightTrail(page);
      await expect(hitPoints(page)).toHaveAttribute("value", String(GNOME.hitPoints));
      const banner = {
        live: t("skirmish.phaseRound", { phase: "work", round: 1 }),
        correspondence: t("fights.modes.correspondence.name"),
      }[mode];
      // The panel scrolls with the page: it is neither sticky nor fixed.
      await expect(page.getByRole(...named("region", banner))).toHaveCSS(
        "position",
        /^(?:static|relative)$/u,
      );

      await revisit(page, "back");
      await expect(page.getByText(t("skirmish.refused.busy"))).toBeVisible();
      await expect(page.getByRole(...named("button", t("skirmish.start")))).toHaveCount(0);

      await sitePanel.goHome(page);
      const condition = page.getByRole(...named("region", t("home.widgets.vitals.name")));
      await expect(hitPoints(page)).toHaveAttribute("value", String(GNOME.hitPoints));
      await click(condition.getByRole(...named("link", t("fights.current"))));
      await expectFightTrail(page);
      await expect(hitPoints(page)).toHaveAttribute("value", String(GNOME.hitPoints));

      const ending = page.getByRole(...named("region", t("skirmish.ended.fledByHost")));
      await click(page.getByRole(...named("button", t("fights.flee"))));
      await expect(ending).toBeVisible();
      await expectFightTrail(page);
      await expect(
        page.getByRole(...named("link", t("fights.chooseMonsterFor", { mode }))),
      ).toBeVisible();

      await click(ending.getByRole(...named("button", t("skirmish.ended.undoFlee"))));
      await expect(hitPoints(page)).toBeVisible();
      await expectFightTrail(page);
    });
  }

  test("a won fight shows how it ended, above the next choices", async ({ account, page }) => {
    const startedAt = new Date(Date.now() - 2 * MS_PER_HOUR);
    const slainAt = new Date(Date.now() - MS_PER_HOUR);
    await seedFight(account, GNOME.id, startedAt, { slainAt });
    await logIn(page, account, "/fight");

    await expectFightTrail(page);
    const ending = page.getByRole(...named("region", t("skirmish.ended.won")));
    await expect(ending.getByRole("term")).toHaveText([
      t("skirmish.ended.gold"),
      t("skirmish.ended.youDealt"),
      t("skirmish.ended.totalGained"),
    ]);
    await expect(ending.getByRole("definition")).toHaveText([
      String(GNOME.prize),
      t("skirmish.ended.damage", { damage: GNOME.hitPoints * checkOffDamage(GNOME) }),
      t("skirmish.ended.total", { gold: GNOME.prize }),
    ]);
    await expect(ending.getByRole("paragraph")).toHaveText([
      t("skirmish.ended.wonText", { monster: GNOME.name }),
    ]);
    await expect(
      page.getByRole(...named("link", t("fights.chooseMonsterFor", { mode: "live" }))),
    ).toBeVisible();
  });
});
