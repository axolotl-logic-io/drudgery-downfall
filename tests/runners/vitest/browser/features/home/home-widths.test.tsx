import { describe, expect, test, vi } from "vitest";
import { type Locator, page, userEvent } from "vitest/browser";
import { ACTIVITY, HOME } from "#storybook/shared/home.ts";
import { CHAPTER_TWO, LIFE, THESIS } from "#storybook/shared/passages.ts";
import { SKIRMISH_IN_PROGRESS } from "#storybook/shared/skirmishes.ts";
import { holdAction } from "#tests/runners/vitest/browser/shared/hold-action-test-kit.ts";
import { inPageFrame } from "#tests/runners/vitest/browser/shared/page-frame-test-kit.tsx";
import { renderInSite } from "#tests/runners/vitest/browser/shared/render-in-site-test-kit.tsx";
import {
  boxOf,
  LAPTOP_VIEWPORT,
  PHONE_VIEWPORT,
  setViewport,
} from "#tests/runners/vitest/browser/shared/stable/browser.ts";
import { t } from "#tests/shared/site-text.ts";
import { containing, named } from "#tests/shared/stable/named.ts";
import { smallTargets } from "#tests/shared/touch-targets-test-kit.ts";
import { changeSnoozesAction } from "@/actions/features/inbox/snooze-actions.ts";
import { STREAK_TABLE_DAYS } from "@/shared/constants/streaks.ts";
import { HomePage } from "@/web/features/home/home-page.tsx";

const TABLET_VIEWPORT = { width: 820, height: 1180 };
const PHONE_DAYS = 3;
const ESSAY = CHAPTER_TWO.name ?? "";
const PIANO = "Practice piano";
const WALK = "Morning walk";
const WATER = "Drink a glass of water";
const PASSPORT = "Renew my passport";
const LONG = "Donaudampfschifffahrtsgesellschaftskapitän".repeat(3);

async function renderHome(home = HOME): Promise<void> {
  await renderInSite(
    inPageFrame(<HomePage activity={ACTIVITY} fight={SKIRMISH_IN_PROGRESS} home={home} />),
  );
}

function condition(): Locator {
  return page.getByRole(...named("region", t("home.widgets.vitals.name")));
}

function suggestions(): Locator {
  return page.getByRole(...named("region", t("home.widgets.inbox.name")));
}

function menuOf(text: string): Locator {
  return suggestions().getByRole(...named("button", t("passages.actions", { text })));
}

function snoozeButton(text: string): Locator {
  return suggestions().getByRole(...named("button", t("inbox.snoozeTask", { text })));
}

function snoozeChoice(): Locator {
  return page.getByRole(...named("menuitem", t("inbox.snooze")));
}

function daysOf(habit: string): Locator {
  return suggestions()
    .getByRole("row")
    .filter({ hasText: habit })
    .getByRole(...named("button", containing(`${habit}, `)));
}

function isSidewaysScrollable(): boolean {
  const { scrollWidth, clientWidth } = document.documentElement;
  return scrollWidth > clientWidth;
}

describe("the width of Home", () => {
  test("a wide page has the condition beside seven days", async () => {
    await setViewport(LAPTOP_VIEWPORT);
    await renderHome();
    const panel = await boxOf(condition());
    const list = await boxOf(suggestions());

    expect(list.left).toBeGreaterThan(panel.right);
    await expect.element(daysOf(WALK)).toHaveLength(STREAK_TABLE_DAYS);
  });

  test("a narrower page has the condition above seven days", async () => {
    await setViewport(TABLET_VIEWPORT);
    await renderHome();
    const panel = await boxOf(condition());
    const list = await boxOf(suggestions());

    expect(list.top).toBeGreaterThan(panel.bottom);
    await expect.element(daysOf(WALK)).toHaveLength(STREAK_TABLE_DAYS);
  });

  test("a phone has the last three days, and large enough controls", async () => {
    await setViewport(PHONE_VIEWPORT);
    await renderHome();

    await expect.element(daysOf(WALK)).toHaveLength(PHONE_DAYS);
    await expect.element(snoozeButton(WALK)).not.toBeInTheDocument();
    await expect(smallTargets()).resolves.toStrictEqual([]);
  });

  test.for([LAPTOP_VIEWPORT, TABLET_VIEWPORT, PHONE_VIEWPORT])(
    "long names fit at $width pixels",
    async (viewport) => {
      await setViewport(viewport);
      await renderHome({
        ...HOME,
        goals: HOME.goals.map((goal) => ({ ...goal, name: LONG })),
        tasks: HOME.tasks.map((task) => ({ ...task, text: LONG })),
        parts: HOME.parts.map((part) => ({ ...part, name: LONG })),
      });

      await expect.element(suggestions()).toBeVisible();
      expect(isSidewaysScrollable()).toBe(false);
    },
  );
});

describe("snoozing on Home", () => {
  test("a wide page has a button for it, and no choice in the menu", async () => {
    await setViewport(LAPTOP_VIEWPORT);
    await renderHome();
    await expect.element(snoozeButton(WALK)).toBeVisible();
    await expect.element(snoozeButton(ESSAY)).toBeVisible();
    await expect.element(menuOf(ESSAY)).not.toBeInTheDocument();

    await menuOf(WALK).click();

    await expect.element(page.getByRole("menu")).toBeVisible();
    await expect.element(snoozeChoice()).not.toBeInTheDocument();

    await userEvent.keyboard("{ArrowDown}");

    await expect.element(page.getByRole("menuitem").first()).toHaveFocus();
  });

  test.for([
    {
      kind: "a habit",
      text: WALK,
      next: WATER,
      change: { kind: "snooze", goalId: LIFE.id, snoozed: true },
    },
    {
      kind: "a one-off task",
      text: PASSPORT,
      next: WATER,
      change: { kind: "snooze", goalId: LIFE.id, snoozed: true },
    },
    {
      kind: "an essay",
      text: ESSAY,
      next: PIANO,
      change: { kind: "snooze-passage", goalId: THESIS.id, snoozed: true },
    },
  ])(
    "a phone has it in the menu of $kind, and the focus goes to the next menu",
    async ({ text, next, change }) => {
      const snooze = holdAction(vi.mocked(changeSnoozesAction));
      await setViewport(PHONE_VIEWPORT);
      await renderHome();
      menuOf(text).element().focus();
      await userEvent.keyboard("{Enter}");

      await expect.element(snoozeChoice()).toHaveFocus();

      await userEvent.keyboard("{Enter}");

      await expect(snooze.called).resolves.toMatchObject([change]);
      await expect.element(menuOf(text)).not.toBeInTheDocument();
      await expect.element(page.getByRole("menu")).not.toBeInTheDocument();
      await expect.element(menuOf(next)).toHaveFocus();

      snooze.answer({ kind: "saved" });
    },
  );
});
