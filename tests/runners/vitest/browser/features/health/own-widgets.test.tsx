import type { JSX } from "react";
import { describe, expect, test, vi } from "vitest";
import { type Locator, page } from "vitest/browser";
import { HOME } from "#storybook/shared/home.ts";
import { HOST, MARLOW, SKIRMISH_VIEW } from "#storybook/shared/skirmishes.ts";
import { holdAction } from "#tests/runners/vitest/browser/shared/hold-action-test-kit.ts";
import { inPageFrame } from "#tests/runners/vitest/browser/shared/page-frame-test-kit.tsx";
import { renderInSite } from "#tests/runners/vitest/browser/shared/render-in-site-test-kit.tsx";
import { t } from "#tests/shared/site-text.ts";
import { named } from "#tests/shared/stable/named.ts";
import { givePotionAction } from "@/actions/features/potions/potion-actions.ts";
import type { PotionKind } from "@/domain/features/potions/potions.ts";
import { SKIRMISH_WIDGET } from "@/domain/features/skirmishes/skirmish-pins.ts";
import { experienceOf } from "@/rules/features/experience/experience.ts";
import { NO_EVENTS } from "@/shared/constants/experience.ts";
import { HomePage } from "@/web/features/home/home-page.tsx";
import { OwnFight } from "@/web/features/skirmishes/own-fight.tsx";

const VITALS = t("home.widgets.vitals.name");
const MENU = t("home.widgets.inbox.name");
const HEALTH = 85;
const HEALTH_LATER = 40;
const EXPERIENCE = experienceOf({ ...NO_EVENTS, "checking-off": 40 }, 0);
const ACTIVITY = {
  experience: EXPERIENCE,
  health: HEALTH,
  potions: { healing: 2, resurrection: 1 },
  skirmish: undefined,
};

function homePage(): JSX.Element {
  return inPageFrame(<HomePage activity={ACTIVITY} fight={undefined} home={HOME} />);
}

function fightPage(): JSX.Element {
  return inPageFrame(
    <OwnFight
      activity={ACTIVITY}
      home={HOME}
      pins={SKIRMISH_WIDGET.options.map((id, row) => ({ id, row }))}
      skirmish={{ view: SKIRMISH_VIEW, viewer: HOST }}
      timeZone="UTC"
    />,
  );
}

/** Answers the fight page's requests with the reader's health at the time. */
function answerWithHealth(health: number): void {
  vi.spyOn(globalThis, "fetch").mockImplementation(() =>
    Promise.resolve(
      Response.json({
        ...SKIRMISH_VIEW,
        fighters: SKIRMISH_VIEW.fighters.map((fighter) =>
          fighter.id === MARLOW.id ? { ...fighter, health } : fighter,
        ),
        readAt: SKIRMISH_VIEW.readAt + 1,
      }),
    ),
  );
}

function pinned(name: string): Locator {
  return page.getByRole(...named("region", t("home.pinned"))).getByRole(...named("region", name));
}

function useButton(kind: PotionKind): Locator {
  return pinned(VITALS).getByRole(
    ...named("button", t("potions.useNamed", { potion: t(`potions.names.${kind}`) })),
  );
}

/** The widget's row in All widgets. */
function row(name: string): Locator {
  return page
    .getByRole(...named("region", t("home.all")))
    .getByRole("row")
    .filter({ hasText: name });
}

const PAGES = [
  { name: "Home", content: homePage },
  { name: "the Fight page", content: fightPage },
];

describe.for(PAGES)("the widgets about the reader on $name", ({ content }) => {
  test("one shows health, then experience, then the potions, once each", async () => {
    answerWithHealth(HEALTH);
    await renderInSite(content());
    const vitals = pinned(VITALS);
    const circle = t("health.circle", { circle: EXPERIENCE.circle });

    await expect
      .element(vitals.getByRole(...named("meter", t("health.health"))))
      .toHaveAttribute("value", String(HEALTH));
    await expect
      .element(
        vitals.getByRole(
          ...named("progressbar", t("experience.progressLabel", { next: EXPERIENCE.circle + 1 })),
        ),
      )
      .toBeVisible();

    const text = (await vitals.findElement()).textContent;
    const inOrder = [
      VITALS,
      circle,
      t("health.health"),
      circle,
      t("potions.held.healing"),
      t("potions.held.resurrection"),
    ];

    expect(text.match(new RegExp([...new Set(inOrder)].join("|"), "gu"))).toStrictEqual(inOrder);
    await expect.element(useButton("healing")).toBeEnabled();
    await expect.element(useButton("resurrection")).toBeDisabled();
  });

  test("a healing potion can be used", async () => {
    answerWithHealth(HEALTH);
    const use = holdAction(vi.mocked(givePotionAction));
    await renderInSite(content());
    await useButton("healing").click();

    await expect(use.called).resolves.toStrictEqual([{ potion: "healing" }]);
    await expect.element(useButton("healing")).toHaveAttribute("aria-busy", "true");

    use.answer({ kind: "saved" });

    await expect.element(page.getByText(t("potions.used.healing"))).toBeVisible();
  });

  test("the other is the Menu, and both say what they show", async () => {
    answerWithHealth(HEALTH);
    await renderInSite(content());

    await expect.element(pinned(MENU).getByRole(...named("list", MENU))).toBeVisible();
    await expect.element(row(MENU).getByText(t("home.widgets.inbox.shows"))).toBeVisible();
    await expect.element(row(VITALS).getByText(t("home.widgets.vitals.shows"))).toBeVisible();
  });
});

test("the Fight page's health follows the fight", async () => {
  answerWithHealth(HEALTH_LATER);
  await renderInSite(fightPage());

  await expect
    .element(pinned(VITALS).getByRole(...named("meter", t("health.health"))))
    .toHaveAttribute("value", String(HEALTH_LATER));
});
