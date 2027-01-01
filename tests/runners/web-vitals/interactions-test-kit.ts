import { expect, type Locator, type Page } from "@playwright/test";
import { SMALL, seedSite } from "#tests/runners/playwright/global/seeded-site-test-kit.ts";
import { CHANGE_ROWS } from "#tests/runners/playwright/global/statement-budget-changes-test-kit.ts";
import { logIn } from "#tests/runners/playwright/shared/log-in-test-kit.ts";
import { sitePanel } from "#tests/runners/playwright/shared/parts/site-panel/playwright.ts";
import { timerPanel } from "#tests/runners/playwright/shared/parts/timer-panel/playwright.ts";
import { click } from "#tests/runners/playwright/shared/stable/playwright.ts";
import { requireTestCondition } from "#tests/shared/condition-test-kit.ts";
import { t } from "#tests/shared/site-text.ts";
import { named } from "#tests/shared/stable/named.ts";
import { SAMPLE_GOALS } from "@/cli/drudgery-db/features/sign-in/sample/sample-goals.ts";
import type { User } from "@/domain/features/accounts/user.ts";
import { GOALS_PATH, HOME_PATH } from "@/shared/constants/routes.ts";
import { paragraphPath } from "@/web/shared/features/essays/essay-path.ts";
import { sampleAccount } from "./measurement-test-kit.ts";

type Interaction = (typeof CHANGE_ROWS)[number];
type Perform = () => Promise<void>;

const [SAMPLE_GOAL] = SAMPLE_GOALS;
requireTestCondition(SAMPLE_GOAL !== undefined, "The sample account has a goal");
const [SAMPLE_TASK] = SAMPLE_GOAL.tasks ?? [];
requireTestCondition(SAMPLE_TASK !== undefined, "The sample account's first goal has a task");

/** Something to do on a page of the sample account. */
function onSample(
  name: string,
  path: string,
  prepare: (page: Page) => Perform | Promise<Perform>,
): Interaction {
  return {
    name,
    prepare: async ({ page }) => {
      await logIn(page, await sampleAccount(), path);
      return await prepare(page);
    },
  };
}

function clickFor(target: Locator, outcome: Locator): Perform {
  return async (): Promise<void> => {
    await click(target);
    await expect(outcome).toBeVisible();
  };
}

function heading(page: Page, name: string): Locator {
  return page.getByRole(...named("heading", name, { level: 1 }));
}

async function typeParagraph({
  page,
  account,
}: {
  readonly page: Page;
  readonly account: User;
}): Promise<Perform> {
  const { goal, essay } = await seedSite(account, SMALL);
  await logIn(
    page,
    account,
    paragraphPath({ goalId: goal, essayId: essay }, { place: { kind: "end" } }),
  );
  const field = page.getByRole(...named("textbox", t("essay.paragraphText")));
  const text = "The river rose again.";
  await click(field);
  return async (): Promise<void> => {
    await field.pressSequentially(text);
    await expect(field).toHaveText(text);
  };
}

const INTERACTIONS: readonly Interaction[] = [
  onSample("open the site panel", HOME_PATH, (page) =>
    clickFor(sitePanel.trigger(page), sitePanel.closeButton(page)),
  ),
  onSample("open the Timer panel", HOME_PATH, (page) =>
    clickFor(timerPanel.trigger(page), page.getByRole(...named("dialog", t("timer.panelLabel")))),
  ),
  onSample("open the form for a new task", HOME_PATH, (page) =>
    clickFor(
      page.getByRole(...named("button", t("home.addTask"))).first(),
      page.getByRole(...named("dialog", t("home.addTask"))),
    ),
  ),
  onSample("go from Home to Goals", HOME_PATH, async (page) => {
    const panel = await sitePanel.open(page);
    return clickFor(
      panel.getByRole(...named("link", t("goalsPage.name"))),
      page.getByRole(...named("searchbox", t("goalsPage.search"))),
    );
  }),
  onSample("go from Goals to a goal", GOALS_PATH, (page) =>
    clickFor(
      page
        .getByRole("main")
        .getByRole(...named("link", SAMPLE_GOAL.name))
        .first(),
      heading(page, SAMPLE_GOAL.name),
    ),
  ),
  onSample("search the goals", GOALS_PATH, (page) => {
    const field = page.getByRole(...named("searchbox", t("goalsPage.search")));
    return async (): Promise<void> => {
      await field.pressSequentially(SAMPLE_TASK.text);
      await expect(
        page.getByRole(...named("heading", t("goalsPage.passageMatches"))),
      ).toBeVisible();
    };
  }),
  { name: "type in a paragraph", prepare: typeParagraph },
  ...CHANGE_ROWS,
];

export { INTERACTIONS };
