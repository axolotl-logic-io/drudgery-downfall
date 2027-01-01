import { expect } from "vitest";
import { type Locator, page } from "vitest/browser";
import { sitePanel } from "#tests/runners/vitest/browser/shared/parts/site-panel/browser.ts";
import { click, shown } from "#tests/runners/vitest/browser/shared/stable/browser.ts";
import { quickAddCollectionName } from "#tests/shared/parts/quick-add/names.ts";
import { t } from "#tests/shared/site-text.ts";
import { named } from "#tests/shared/stable/named.ts";
import type { ListPassageKind } from "@/domain/features/passages/passage.ts";
import type { Cadence } from "@/domain/features/streaks/streaks.ts";
import { EVERY_DAY } from "@/shared/constants/schedules.ts";
import { longWeekdayName } from "@/web/shared/utils/calendar-days.ts";

function trigger(): Locator {
  return sitePanel.dialog().getByRole(...named("button", t("quickAdd.panelItem")));
}

function dialog(): Locator {
  return page.getByRole(...named("dialog", t("quickAdd.heading")));
}

function text(): Locator {
  return dialog().getByRole(...named("textbox", t("quickAdd.text")));
}

function howOften(cadence: Cadence): Locator {
  return dialog().getByRole(...named("radio", t(`schedule.per.${cadence}`)));
}

function collection(kind: ListPassageKind): Locator {
  return dialog().getByRole(...named("radio", quickAddCollectionName(kind)));
}

function goal(name: string): Locator {
  return dialog().getByRole(...named("radio", name));
}

function day(weekday: number): Locator {
  return dialog().getByRole(...named("checkbox", longWeekdayName(weekday)));
}

/** Checks that these days are chosen, and no others. */
async function hasDays(days: readonly number[]): Promise<void> {
  for (const each of EVERY_DAY) {
    await expect.element(day(each)).toHaveProperty("checked", days.includes(each));
  }
}

function toGoalButton(): Locator {
  return dialog().getByRole(...named("button", t("quickAdd.toGoal")));
}

function toCollectionButton(): Locator {
  return dialog().getByRole(...named("button", t("quickAdd.toCollection")));
}

function backButton(step: "goal" | "collection"): Locator {
  return dialog().getByRole(...named("button", t(`quickAdd.back.${step}`)));
}

function submitButton(): Locator {
  return dialog().getByRole(...named("button", t("quickAdd.save")));
}

function closeButton(): Locator {
  return dialog().getByRole(...named("button", t("quickAdd.close")));
}

async function open(): Promise<void> {
  await sitePanel.open();
  await click(trigger());
  await shown(dialog());
}

async function toCollections(value: string): Promise<void> {
  await text().fill(value);
  await click(toGoalButton());
  await click(toCollectionButton());
  await shown(submitButton());
}

async function savedTo(kind: ListPassageKind, goalName: string): Promise<void> {
  await shown(
    dialog()
      .getByRole("status")
      .filter({
        hasText: t("quickAdd.saved", { collection: t(`passages.kinds.${kind}`), goal: goalName }),
      }),
  );
}

const quickAdd = {
  backButton,
  closeButton,
  collection,
  day,
  dialog,
  goal,
  hasDays,
  howOften,
  open,
  savedTo,
  submitButton,
  text,
  toGoalButton,
  toCollectionButton,
  toCollections,
  trigger,
};

export { quickAdd };
