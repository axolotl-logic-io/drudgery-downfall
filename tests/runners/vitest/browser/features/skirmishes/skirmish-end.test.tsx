import { describe, expect, test } from "vitest";
import { page } from "vitest/browser";
import {
  GUEST,
  HOST,
  MARLOW,
  MINOTAUR,
  SKIRMISH_VIEW,
  WINNER,
  WON_VIEW,
} from "#storybook/shared/skirmishes.ts";
import { renderInSite } from "#tests/runners/vitest/browser/shared/render-in-site-test-kit.tsx";
import { t } from "#tests/shared/site-text.ts";
import { named } from "#tests/shared/stable/named.ts";
import type { SkirmishOutcome } from "@/domain/features/skirmishes/skirmish.ts";
import { IDLE_ROUNDS } from "@/shared/constants/skirmishes.ts";
import type { SkirmishView, SkirmishViewer } from "@/shared/features/skirmishes/skirmish-view.ts";
import { SkirmishEndCard } from "@/web/features/skirmishes/skirmish-end.tsx";

const MONSTER = { monster: MINOTAUR.name };

const loot = page.getByRole(...named("heading", t("skirmish.ended.loot"), { level: 3 }));

/** What the card lists, each label with its value. */
function facts(): readonly (readonly [string, string])[] {
  const values = page.getByRole("definition").elements();
  return page
    .getByRole("term")
    .elements()
    .map((term, index) => [term.textContent, values[index]?.textContent ?? ""]);
}

function workFacts({ damage, gains }: SkirmishViewer): readonly (readonly [string, string])[] {
  return [
    [t("skirmish.ended.youDealt"), t("skirmish.ended.damage", { damage })],
    [
      t("skirmish.ended.totalGained"),
      t("skirmish.ended.total", { experience: 0, gold: 0, ...gains?.total }),
    ],
  ];
}

const SURVIVED: readonly [string, string] = [
  MINOTAUR.name,
  t("skirmish.ended.survived", { left: SKIRMISH_VIEW.hitPointsLeft }),
];

describe("the card that ends a fight", () => {
  test("shows what a won fight gave as loot, above the other facts", async () => {
    await renderInSite(<SkirmishEndCard view={WON_VIEW} viewer={WINNER} />);

    const card = page.getByRole(...named("region", t("skirmish.ended.won")));
    await expect.element(card.getByText(t("skirmish.ended.wonText", MONSTER))).toBeVisible();
    await expect.element(loot).toBeVisible();
    expect(facts()).toEqual([
      [t("skirmish.ended.gold"), String(MINOTAUR.prize.gold)],
      [t("skirmish.ended.experience"), String(MINOTAUR.prize.experience)],
      ...workFacts(WINNER),
    ]);
  });

  test("says that a won fight gave no loot to someone without a prize", async () => {
    await renderInSite(<SkirmishEndCard view={WON_VIEW} viewer={GUEST} />);

    await expect.element(loot).toBeVisible();
    expect(facts()).toEqual([
      [t("skirmish.ended.gold"), t("skirmish.ended.noPrize")],
      [t("skirmish.ended.experience"), t("skirmish.ended.noPrize")],
      ...workFacts(GUEST),
    ]);
  });

  const endings: readonly {
    readonly name: string;
    readonly outcome: SkirmishOutcome;
    readonly viewer: SkirmishViewer;
    readonly host?: SkirmishView["host"];
    readonly heading: string;
    readonly text: string;
  }[] = [
    {
      name: "a lost fight",
      outcome: "defeated",
      viewer: GUEST,
      host: MARLOW,
      heading: t("skirmish.ended.lost"),
      text: t("skirmish.ended.defeated", MONSTER),
    },
    {
      name: "an abandoned fight",
      outcome: "idle",
      viewer: GUEST,
      host: MARLOW,
      heading: t("skirmish.ended.abandoned"),
      text: t("skirmish.ended.idle", { ...MONSTER, rounds: IDLE_ROUNDS }),
    },
    {
      name: "a fight whose host fled",
      outcome: "fled",
      viewer: GUEST,
      host: MARLOW,
      heading: t("skirmish.ended.fledByHost"),
      text: t("skirmish.ended.hostFled", { ...MONSTER, host: MARLOW.name }),
    },
    {
      name: "a fight whose host fled and then left",
      outcome: "fled",
      viewer: GUEST,
      heading: t("skirmish.ended.fledByHost"),
      text: t("skirmish.ended.hostGone", MONSTER),
    },
    {
      name: "a fight that the reader hosted and fled",
      outcome: "fled",
      viewer: HOST,
      host: MARLOW,
      heading: t("skirmish.ended.fledByHost"),
      text: t("skirmish.ended.youFled", MONSTER),
    },
  ];

  test.for(endings)(
    "names $name, without loot",
    async ({ outcome, viewer, host, heading, text }) => {
      await renderInSite(
        <SkirmishEndCard view={{ ...SKIRMISH_VIEW, host, outcome }} viewer={viewer} />,
      );

      const card = page.getByRole(...named("region", heading));
      await expect.element(card.getByText(text)).toBeVisible();
      await expect.element(loot).not.toBeInTheDocument();
      expect(facts()).toEqual([SURVIVED, ...workFacts(viewer)]);
    },
  );

  test("shows no loot to someone who fled while the fight goes on", async () => {
    const viewer: SkirmishViewer = { ...GUEST, standing: "fled" };
    await renderInSite(<SkirmishEndCard view={SKIRMISH_VIEW} viewer={viewer} />);

    const card = page.getByRole(...named("region", t("skirmish.ended.fled", MONSTER)));
    await expect.element(card).toBeVisible();
    await expect.element(loot).not.toBeInTheDocument();
    expect(facts()).toEqual(workFacts(viewer));
  });

  test("shows a signed-out visitor only how the fight ended", async () => {
    await renderInSite(<SkirmishEndCard view={WON_VIEW} viewer={undefined} />);

    await expect.element(page.getByRole(...named("region", t("skirmish.ended.won")))).toBeVisible();
    await expect.element(loot).not.toBeInTheDocument();
    expect(facts()).toEqual([]);
  });
});
