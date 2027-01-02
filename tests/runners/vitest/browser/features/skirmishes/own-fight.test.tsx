import type { ComponentProps } from "react";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { type Locator, page } from "vitest/browser";
import {
  CORRESPONDENCE_VIEW,
  GUEST,
  HOST,
  JUNIPER,
  MARLOW,
  MINOTAUR,
  ON_BREAK_VIEW,
  REMY,
  SKIRMISH_VIEW,
} from "#storybook/shared/skirmishes.ts";
import { holdAction } from "#tests/runners/vitest/browser/shared/hold-action-test-kit.ts";
import { inPageFrame } from "#tests/runners/vitest/browser/shared/page-frame-test-kit.tsx";
import { renderInSite } from "#tests/runners/vitest/browser/shared/render-in-site-test-kit.tsx";
import {
  boxOf,
  LAPTOP_VIEWPORT,
  PHONE_VIEWPORT,
  setViewport,
} from "#tests/runners/vitest/browser/shared/stable/browser.ts";
import { refresh } from "#tests/runners/vitest/shared/router-test-kit.ts";
import { sampleMonster } from "#tests/shared/fight-view-test-kit.ts";
import { t } from "#tests/shared/site-text.ts";
import { named } from "#tests/shared/stable/named.ts";
import { smallTargets } from "#tests/shared/touch-targets-test-kit.ts";
import { givePotionAction } from "@/actions/features/potions/potion-actions.ts";
import { STORE_PATH } from "@/shared/constants/routes.ts";
import { MS_PER_MINUTE } from "@/shared/constants/time.ts";
import { skirmishDataPath } from "@/shared/features/skirmishes/skirmish-path.ts";
import type {
  BattleLogLine,
  SkirmishFighter,
  SkirmishView,
} from "@/shared/features/skirmishes/skirmish-view.ts";
import { OwnFight } from "@/web/features/skirmishes/own-fight.tsx";

const MONSTER = { monster: MINOTAUR.name };
const ATTACK = { ...MONSTER, attack: MINOTAUR.attack };
const DEAD_HOST = [{ ...MARLOW, health: 0 }, JUNIPER];
const TROGLODYTE = sampleMonster("troglodyte");

/** Answers the page's requests with what changed in the fight since the page came. */
function answerWith(changes: Partial<SkirmishView> = {}): void {
  vi.spyOn(globalThis, "fetch").mockImplementation(() =>
    Promise.resolve(
      Response.json({ ...SKIRMISH_VIEW, readAt: SKIRMISH_VIEW.readAt + 1, ...changes }),
    ),
  );
}

async function openFight(
  changes: Partial<SkirmishView> = {},
  props: Partial<Omit<ComponentProps<typeof OwnFight>, "skirmish">> & {
    readonly viewer?: typeof HOST;
  } = {},
): Promise<void> {
  const { viewer = HOST, ...rest } = props;
  await renderInSite(
    inPageFrame(
      <OwnFight
        activity={{ health: MARLOW.health, potions: { healing: 2, resurrection: 1 } }}
        skirmish={{ view: { ...SKIRMISH_VIEW, ...changes }, viewer }}
        timeZone="UTC"
        {...rest}
      />,
    ),
  );
}

function button(name: string): Locator {
  return page.getByRole(...named("button", name));
}

function row(name: string): Locator {
  return page.getByRole("listitem").filter({
    has: page.getByRole(...named("meter", t("skirmish.healthOf", { fighter: name }))),
  });
}

function healthOf(name: string): Locator {
  return page.getByRole(...named("meter", t("skirmish.healthOf", { fighter: name })));
}

beforeEach(() => {
  answerWith();
  refresh.mockClear();
});

describe("what the panel says", () => {
  test.for([
    {
      reader: "someone alive in a work phase",
      changes: {},
      sentence: t("skirmish.phaseGoal", { ...ATTACK, phase: "work" }),
    },
    {
      reader: "someone on a break",
      changes: ON_BREAK_VIEW,
      sentence: t("skirmish.phaseGoal", { ...ATTACK, phase: "break" }),
    },
    {
      reader: "someone alive in a correspondence fight",
      changes: CORRESPONDENCE_VIEW,
      sentence: t("skirmish.midnightGoal", MONSTER),
    },
    {
      reader: "a dead fighter, who can't hurt the monster",
      changes: { fighters: DEAD_HOST },
      sentence: t("skirmish.attackAfterBreak", ATTACK),
    },
    {
      reader: "a dead fighter in a correspondence fight",
      changes: { ...CORRESPONDENCE_VIEW, fighters: DEAD_HOST },
      sentence: t("skirmish.attackAtMidnight", MONSTER),
    },
    {
      reader: "someone whose monster only writing hurts",
      changes: { monster: TROGLODYTE },
      sentence: t("skirmish.writeGoal", { monster: TROGLODYTE.name }),
    },
  ])("tells $reader what matters to them", async ({ changes, sentence }) => {
    vi.spyOn(Date, "now").mockReturnValue(SKIRMISH_VIEW.readAt);
    answerWith({ ...changes, readAt: SKIRMISH_VIEW.readAt });
    await openFight(changes);

    await expect.element(page.getByText(sentence, { exact: true })).toBeVisible();
  });
});

describe("who hosts", () => {
  const host = page.getByRole("term").filter({ hasText: t("skirmish.hostLabel") });

  test("is there for a guest", async () => {
    await openFight({}, { viewer: GUEST });

    await expect.element(host).toBeVisible();
    await expect.element(page.getByRole("definition").last()).toHaveTextContent(MARLOW.name);
  });

  test("isn't there for the host", async () => {
    await openFight();

    await expect.element(button(t("skirmish.invite"))).toBeVisible();
    await expect.element(host).not.toBeInTheDocument();
  });
});

describe("the width of the page", () => {
  const LONG = "Donaudampfschifffahrtsgesellschaftskapitän".repeat(2);
  const panel = page.getByRole(
    ...named("region", t("skirmish.phaseRound", { phase: "work", round: 3 })),
  );
  const fighters = page.getByRole(...named("region", t("skirmish.fighters")));
  const log = page.getByRole(...named("region", t("skirmish.log.heading")));

  beforeEach(() => {
    vi.spyOn(Date, "now").mockReturnValue(SKIRMISH_VIEW.readAt);
  });

  test("a wide page has the fighters above the log, beside the panel", async () => {
    await setViewport(LAPTOP_VIEWPORT);
    await openFight();

    expect((await boxOf(fighters)).left).toBeGreaterThan((await boxOf(panel)).right);
    expect((await boxOf(log)).left).toBeGreaterThan((await boxOf(panel)).right);
    expect((await boxOf(log)).top).toBeGreaterThan((await boxOf(fighters)).bottom);
  });

  test("a narrower page has the fighters beside the log, under the panel", async () => {
    await setViewport({ width: 820, height: 1180 });
    await openFight();

    expect((await boxOf(fighters)).top).toBeGreaterThan((await boxOf(panel)).bottom);
    expect((await boxOf(log)).left).toBeGreaterThan((await boxOf(fighters)).right);
  });

  test("a phone has them one under the other, with large enough controls", async () => {
    await setViewport(PHONE_VIEWPORT);
    await openFight();

    expect((await boxOf(fighters)).top).toBeGreaterThan((await boxOf(panel)).bottom);
    expect((await boxOf(log)).top).toBeGreaterThan((await boxOf(fighters)).bottom);
    await expect(smallTargets()).resolves.toStrictEqual([]);
  });

  test.for([LAPTOP_VIEWPORT, PHONE_VIEWPORT])(
    "a long name fits at $width pixels",
    async (viewport) => {
      const fighterNamed = [REMY, { ...JUNIPER, name: LONG }, MARLOW];
      answerWith({ fighters: fighterNamed });
      await setViewport(viewport);
      await openFight({ fighters: fighterNamed });

      await expect.element(healthOf(LONG)).toBeInTheDocument();
      const { scrollWidth, clientWidth } = document.documentElement;
      expect(scrollWidth).toBeLessThanOrEqual(clientWidth);
    },
  );
});

describe("what hurts the monster", () => {
  const lost = page.getByText(t("skirmish.workIsLost"));

  test("is any subgoal or any writing, with its damage", async () => {
    await openFight();
    const damage = t("fights.damageFrom.any-check-off", { damage: 2 });

    await expect.element(page.getByText(damage)).toBeVisible();
    await expect.element(lost).not.toBeInTheDocument();
  });

  test("doesn't include the work of a dead reader", async () => {
    answerWith({ fighters: DEAD_HOST });
    await openFight({ fighters: DEAD_HOST });

    await expect.element(lost).toBeVisible();
  });
});

describe("the fighters", () => {
  test("come with the lowest health first, and say who needs help", async () => {
    await openFight();

    await expect.element(row(REMY.name).getByText(t("skirmish.dead"))).toBeVisible();
    expect(
      page
        .getByRole("meter")
        .elements()
        .map((meter) => meter.getAttribute("value")),
    ).toStrictEqual(
      [SKIRMISH_VIEW.hitPointsLeft, REMY.health, JUNIPER.health, MARLOW.health].map(String),
    );
  });

  test("get a potion from the button in their row", async () => {
    const give = holdAction(vi.mocked(givePotionAction));
    await openFight();
    const resurrect = button(t("skirmish.resurrectNamed", { fighter: REMY.name }));
    await resurrect.click();

    await expect(give.called).resolves.toStrictEqual([
      { potion: "resurrection", fighter: REMY.id },
    ]);
    await expect.element(resurrect).toHaveAttribute("aria-busy", "true");

    give.answer({ kind: "saved" });

    await expect.element(resurrect).not.toHaveAttribute("aria-busy", "true");
  });

  test("include the reader, who can drink a potion here", async () => {
    const give = holdAction(vi.mocked(givePotionAction));
    await openFight();
    await button(t("skirmish.healNamed", { fighter: t("skirmish.you") })).click();

    await expect(give.called).resolves.toStrictEqual([{ potion: "healing", fighter: MARLOW.id }]);
    give.answer({ kind: "saved" });
  });

  test("lead to the Store when the reader has no potion, but only if they need one", async () => {
    await openFight({}, { activity: { health: 85, potions: { healing: 0, resurrection: 0 } } });
    const buy = named("link", t("skirmish.buyPotion"));

    await expect.element(row(REMY.name).getByRole(...buy)).toHaveAttribute("href", STORE_PATH);
    await expect.element(row(t("skirmish.you")).getByRole(...buy)).not.toBeInTheDocument();
  });

  test("have the health that the fight has now", async () => {
    const fighters: readonly SkirmishFighter[] = [REMY, JUNIPER, { ...MARLOW, health: 40 }];
    answerWith({ fighters });
    await openFight();

    await expect.element(healthOf(t("skirmish.you"))).toHaveAttribute("value", "40");
  });
});

describe("the side panel", () => {
  const START_TIMER = named("button", t("timer.start"));

  test("has the host's controls and the timer for the host", async () => {
    await openFight();
    await button(t("skirmish.panel.open")).click();
    const panel = page.getByRole(...named("dialog", t("skirmish.panel.label")));

    await expect.element(panel.getByRole("tab")).toHaveLength(2);
    await expect.element(panel.getByText(t("skirmish.choosePerson"))).toBeVisible();

    await panel.getByRole(...named("tab", t("skirmish.panel.tabNames.timer"))).click();

    await expect.element(panel.getByRole(...START_TIMER)).toBeVisible();
    await expect.element(panel.getByText(t("skirmish.choosePerson"))).not.toBeVisible();
  });

  test("has only the timer for a guest", async () => {
    await openFight({}, { viewer: GUEST });
    await button(t("timer.openPanel")).click();
    const panel = page.getByRole(...named("dialog", t("timer.panelLabel")));

    await expect.element(panel.getByRole(...START_TIMER)).toBeVisible();
    await expect.element(panel.getByRole("tab")).not.toBeInTheDocument();
  });
});

describe("the whole log", () => {
  const log = page.getByRole(...named("log", t("skirmish.log.heading")));
  const start = Date.parse("2026-12-01T08:00:00Z");

  function hits(from: number, to: number): readonly BattleLogLine[] {
    return Array.from({ length: to - from }, (_, index) => ({
      kind: "damage",
      at: start + (from + index) * MS_PER_MINUTE,
      fighters: [MARLOW],
      damage: from + index,
    }));
  }

  test("stays when an answer has only its newest lines", async () => {
    answerWith({ ...CORRESPONDENCE_VIEW, log: hits(70, 121), readAt: SKIRMISH_VIEW.readAt + 1 });
    await openFight({ ...CORRESPONDENCE_VIEW, log: hits(0, 120) });

    await expect.element(log.getByRole("listitem")).toHaveLength(121);
    expect(vi.mocked(fetch).mock.calls.map(([url]) => String(url))).toContainEqual(
      expect.stringContaining(skirmishDataPath(SKIRMISH_VIEW.code, start + 70 * MS_PER_MINUTE)),
    );
  });
});

describe("a fight that is over for the reader", () => {
  test.for([
    { name: "someone killed the monster", changes: { hitPointsLeft: 0, outcome: "slaying" } },
    { name: "the host removed them", changes: { fighters: [REMY, JUNIPER] } },
  ] as const)("asks for the next page once $name", async ({ changes }) => {
    answerWith(changes);
    await openFight();

    await expect.poll(() => refresh.mock.calls.length).toBeGreaterThan(0);
  });

  test("but not while it goes on", async () => {
    answerWith({ hitPointsLeft: 9 });
    await openFight();

    await expect
      .element(page.getByRole(...named("meter", t("fights.meter", MONSTER))))
      .toHaveAttribute("value", "9");
    expect(refresh).not.toHaveBeenCalled();
  });
});
