import type { ComponentProps } from "react";
import { describe, expect, test, vi } from "vitest";
import { type Locator, page } from "vitest/browser";
import { ACTIVITY, HOME, NEW_HOME } from "#storybook/shared/home.ts";
import { SKIRMISH_IN_PROGRESS } from "#storybook/shared/skirmishes.ts";
import { holdAction } from "#tests/runners/vitest/browser/shared/hold-action-test-kit.ts";
import { ADD_GOALS, FIRST_STEP } from "#tests/runners/vitest/browser/shared/no-goals-text.ts";
import { inPageFrame } from "#tests/runners/vitest/browser/shared/page-frame-test-kit.tsx";
import { quickAdd } from "#tests/runners/vitest/browser/shared/parts/quick-add/browser.ts";
import { renderInSite } from "#tests/runners/vitest/browser/shared/render-in-site-test-kit.tsx";
import { STREAK_GOAL, TODAY } from "#tests/runners/vitest/browser/shared/streak-goal-samples.ts";
import { sampleMonster } from "#tests/shared/fight-view-test-kit.ts";
import { t } from "#tests/shared/site-text.ts";
import { named } from "#tests/shared/stable/named.ts";
import { changeSnoozesAction } from "@/actions/features/inbox/snooze-actions.ts";
import { givePotionAction } from "@/actions/features/potions/potion-actions.ts";
import { listQuickAddGoalsAction } from "@/actions/features/quick-add/quick-add-actions.ts";
import { MAX_HEALTH } from "@/data/features/health/health.ts";
import type { PotionKind } from "@/domain/features/potions/potions.ts";
import { FIGHT_PATH } from "@/shared/constants/routes.ts";
import { HomePage } from "@/web/features/home/home-page.tsx";

const SNOOZED = HOME.tasks.slice(0, 2).map(({ id }) => ({ id }));
const { monster, hitPointsLeft } = SKIRMISH_IN_PROGRESS;

async function renderHome(props: Partial<ComponentProps<typeof HomePage>> = {}): Promise<void> {
  await renderInSite(
    inPageFrame(<HomePage activity={ACTIVITY} fight={undefined} home={HOME} {...props} />),
  );
}

function button(name: string): Locator {
  return page.getByRole(...named("button", name));
}

function condition(): Locator {
  return page.getByRole(...named("region", t("home.widgets.vitals.name")));
}

function suggestions(): Locator {
  return page.getByRole(...named("region", t("home.widgets.inbox.name")));
}

function useButton(kind: PotionKind): Locator {
  return button(t("potions.useNamed", { potion: t(`potions.names.${kind}`) }));
}

function unsnoozeButton(count: number): Locator {
  return suggestions().getByRole(...named("button", t("inbox.unsnoozeItems", { count })));
}

describe("Home", () => {
  test("shows health and potions, then the two buttons, then Suggestions", async () => {
    await renderHome();
    const addGoal = button(t("newGoal.open"));
    const addSubgoal = button(t("home.addTask"));

    await expect
      .element(condition().getByRole(...named("meter", t("health.health"))))
      .toHaveAttribute("value", String(ACTIVITY.health));

    const inOrder = [condition(), addSubgoal, addGoal, suggestions()].map((part) => part.element());
    const main = page.getByRole("main").element();

    expect(
      [...main.querySelectorAll<HTMLElement>("*")].filter((part) => inOrder.includes(part)),
    ).toStrictEqual(inOrder);
    await expect.element(page.getByRole("region")).toHaveLength(2);
    await expect.element(addSubgoal).toHaveLength(1);
  });

  test("Add Subgoal opens Quick Add, which starts empty and returns focus to the button", async () => {
    vi.mocked(listQuickAddGoalsAction).mockResolvedValue({
      kind: "saved",
      goals: [{ ...STREAK_GOAL, sharing: { kind: "private" }, passages: [], today: TODAY }],
    });
    await renderHome();
    const add = button(t("home.addTask"));
    await add.click();

    await expect.element(quickAdd.text()).toHaveFocus();

    await quickAdd.text().fill("Call grandma");
    await quickAdd.closeButton().click();

    await expect.element(quickAdd.dialog()).not.toBeInTheDocument();
    await expect.element(add).toHaveFocus();

    await add.click();

    await expect.element(quickAdd.text()).toHaveValue("");
  });

  test("Add Goal opens the form for a goal", async () => {
    await renderHome();
    await button(t("newGoal.open")).click();

    await expect.element(page.getByRole(...named("dialog", t("newGoal.title")))).toBeVisible();
  });
});

describe("the fight on Home", () => {
  test("shows the hit points of the monster, and leads to the Fight page", async () => {
    await renderHome({ fight: SKIRMISH_IN_PROGRESS });

    await expect
      .element(condition().getByRole(...named("link", t("fights.current"))))
      .toHaveAttribute("href", FIGHT_PATH);
    await expect
      .element(
        condition().getByRole(...named("meter", t("fights.meter", { monster: monster.name }))),
      )
      .toHaveAttribute("value", String(hitPointsLeft));
  });

  test("draws the monster that the user fights", async () => {
    const hydra = sampleMonster("hydra");
    await renderHome({ fight: { ...SKIRMISH_IN_PROGRESS, monster: hydra } });

    await expect
      .element(condition().getByRole(...named("meter", t("fights.meter", { monster: hydra.name }))))
      .toHaveAttribute("max", String(hydra.hitPoints));
    expect(
      [...condition().element().querySelectorAll<HTMLElement>("[data-monster]")].map((art) =>
        art.getAttribute("data-monster"),
      ),
    ).toStrictEqual(["hydra", "hydra"]);
  });

  test("has a link that starts one outside a fight", async () => {
    await renderHome();

    await expect.element(condition().getByRole("meter")).toHaveLength(1);
    await expect
      .element(condition().getByRole(...named("link", t("fights.choose"))))
      .toHaveAttribute("href", FIGHT_PATH);
  });
});

describe("the potions on Home", () => {
  test("have a button only for one that helps, which uses it", async () => {
    const use = holdAction(vi.mocked(givePotionAction));
    await renderHome();

    await expect
      .element(condition().getByText(t("potions.held.resurrection"), { exact: false }))
      .toBeVisible();
    await expect.element(useButton("resurrection")).not.toBeInTheDocument();

    await useButton("healing").click();

    await expect(use.called).resolves.toStrictEqual([{ potion: "healing" }]);
    await expect.element(useButton("healing")).toHaveAttribute("aria-busy", "true");

    use.answer({ kind: "saved" });

    await expect.element(page.getByText(t("potions.used.healing"))).toBeVisible();
  });

  test.for([
    { when: "at full health", activity: { ...ACTIVITY, health: MAX_HEALTH } },
    {
      when: "with none left",
      activity: { ...ACTIVITY, potions: { healing: 0, resurrection: 1 } },
    },
  ])("have no button $when", async ({ activity }) => {
    await renderHome({ activity });

    await expect
      .element(condition().getByText(t("potions.held.healing"), { exact: false }))
      .toBeVisible();
    await expect.element(condition().getByRole("button")).not.toBeInTheDocument();
  });
});

describe("Home without health", () => {
  test("has an empty meter, and a button only for the potion that brings health back", async () => {
    await renderHome({ activity: { ...ACTIVITY, health: 0 } });

    await expect
      .element(condition().getByRole(...named("meter", t("health.health"))))
      .toHaveAttribute("value", "0");
    await expect.element(useButton("resurrection")).toBeEnabled();
    await expect.element(useButton("healing")).not.toBeInTheDocument();
  });
});

describe("the snoozed items on Home", () => {
  test("have no button while nothing is snoozed", async () => {
    await renderHome();

    await expect.element(suggestions()).toBeVisible();
    await expect.element(unsnoozeButton(0)).not.toBeInTheDocument();
  });

  test("come back with the button, which goes and passes the focus to the list", async () => {
    const unsnooze = holdAction(vi.mocked(changeSnoozesAction));
    await renderHome({ home: { ...HOME, snoozes: SNOOZED } });
    await unsnoozeButton(SNOOZED.length).click();

    await expect(unsnooze.called).resolves.toStrictEqual([{ kind: "unsnooze-all" }]);
    await expect.element(unsnoozeButton(SNOOZED.length)).not.toBeInTheDocument();
    expect(suggestions().element().contains(document.activeElement)).toBe(true);

    unsnooze.answer({ kind: "saved" });
  });
});

describe("Home without an active goal", () => {
  test("says what to do first, and adds a goal but no subgoal", async () => {
    await renderHome({ home: NEW_HOME });

    await expect
      .element(suggestions().getByText(`${FIRST_STEP} ${t("inbox.noGoals")}`))
      .toBeVisible();
    await expect.element(button(t("newGoal.open"))).toBeVisible();
    await expect.element(button(t("home.addTask"))).not.toBeInTheDocument();
    await expect.element(suggestions().getByRole("link")).not.toBeInTheDocument();

    await suggestions()
      .getByRole(...named("button", ADD_GOALS))
      .click();

    await expect.element(page.getByRole(...named("dialog", t("newGoal.title")))).toBeVisible();
  });
});
