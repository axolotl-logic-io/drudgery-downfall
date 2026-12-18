import { expect, type Locator, type Page } from "@playwright/test";
import { readActivitySchedule } from "@/server/reads/activities/activity-reads.ts";
import { saveActivity } from "@/server/writes/activities/activity-writes.ts";
import { ensureLife } from "@/server/writes/grimoires/store.ts";
import type { User } from "@/shared/contracts/accounts/user.ts";
import { ACCOUNT_COPY } from "@/shared/presentation/copy/account.ts";
import { ACTIVITIES_COPY } from "@/shared/presentation/copy/activities.ts";
import { CADENCE_COPY } from "@/shared/presentation/copy/cadence.ts";
import { CREDITS_COPY } from "@/shared/presentation/copy/credits.ts";
import { FIGHTS_COPY } from "@/shared/presentation/copy/fights.ts";
import { GRIMOIRE_OVERVIEW_COPY } from "@/shared/presentation/copy/grimoire-overview.ts";
import { NEW_GRIMOIRE_COPY } from "@/shared/presentation/copy/grimoires.ts";
import { HOME_COPY } from "@/shared/presentation/copy/home.ts";
import { LIBRARY_COPY } from "@/shared/presentation/copy/library.ts";
import { LOGIN_COPY } from "@/shared/presentation/copy/login.ts";
import { PROFILE_COPY } from "@/shared/presentation/copy/profile.ts";
import { SETTINGS_COPY } from "@/shared/presentation/copy/settings.ts";
import { SIGNUP_COPY } from "@/shared/presentation/copy/signup.ts";
import { TIMER_COPY } from "@/shared/presentation/copy/timer.ts";
import { WORKSPACES_COPY } from "@/shared/presentation/copy/workspaces.ts";
import { GHOUL } from "../support/fights-test-kit.ts";
import { quickAdd } from "../support/parts/quick-add/playwright.ts";
import { sitePanel } from "../support/parts/site-panel/playwright.ts";
import { named } from "../support/stable/named.ts";
import { requireTestCondition } from "../support/test-condition.ts";
import { testDatabaseTime } from "../support/test-database/clock-test-kit.ts";
import type { TestData } from "../support/test-database/data-test-kit.ts";
import { seedFight } from "../support/test-database/fight-test-kit.ts";
import { type PageName, SIGNED_OUT_PAGE } from "./options.ts";

const SEED_SUFFIX_LENGTH = 8;

type Marker = (page: Page) => Locator;

interface Seed {
  readonly questId: string;
  readonly quest: string;
  readonly task: string;
  readonly activityId: string;
  readonly activity: string;
}

interface LighthousePage {
  readonly path: string;
  readonly marker: Marker;
  readonly ownContent?: true;
  readonly change: {
    readonly from: string;
    readonly openScope: (page: Page) => Locator | Promise<Locator>;
    readonly link: string;
  };
  readonly dialog?: { readonly open: string; readonly name: string };
}

// A signed-in user's data for every page, including the Life grimoire
// that sign-in normally creates.
async function seedPages(
  testData: TestData & { readonly account: User },
): Promise<Seed> {
  const { account } = testData;
  await ensureLife(account.id);
  const suffix = crypto.randomUUID().slice(0, SEED_SUFFIX_LENGTH);
  const quest = await testData.quest(`Lighthouse garden ${suffix}`);
  const task = `Order seeds ${suffix}`;
  const { id: taskId } = await testData.task(quest, task, "daily");
  const activity = `Tend garden ${suffix}`;
  await saveActivity(account.id, {
    name: activity,
    start: "2020-01-01",
    end: "2090-12-31",
    days: ACTIVITIES_COPY.weekdays.map((_, index) => index),
    passageIds: [],
    taskIds: [taskId],
  });
  const schedule = await readActivitySchedule(account.id, account.timeZone);
  const planned = schedule.activities.find(({ name }) => name === activity);
  requireTestCondition(planned !== undefined, "The activity was saved");
  await seedFight(account, GHOUL.id, await testDatabaseTime());
  return {
    questId: quest.id,
    quest: quest.name,
    task,
    activityId: planned.id,
    activity,
  };
}

function main(page: Page): Locator {
  return page.getByRole("main");
}

function mainText(text: string): Marker {
  return (page: Page): Locator =>
    page.getByRole("main").getByText(text, { exact: true });
}

// A list item's text in the main content.
function mainItem(text: string): Marker {
  return (page: Page): Locator =>
    page
      .getByRole("main")
      .getByRole("listitem")
      .getByText(text, { exact: true });
}

function mainLink(name: string): Marker {
  return (page: Page): Locator =>
    page.getByRole("main").getByRole(...named("link", name));
}

function editorName(page: Page): Locator {
  return main(page)
    .getByRole(...named("textbox", ACTIVITIES_COPY.name))
    .filter({ visible: true });
}

function lighthousePages(seed: Seed): Record<PageName, LighthousePage> {
  const home = {
    path: "/",
    marker: (page: Page): Locator =>
      page
        .getByRole(...named("table", CADENCE_COPY.words("daily").heading))
        .getByText(seed.task, { exact: true }),
    ownContent: true,
    change: {
      from: "/library",
      openScope: sitePanel.open,
      link: HOME_COPY.headerLink,
    },
  } satisfies LighthousePage;
  return {
    login: {
      path: "/login",
      marker: mainText(LOGIN_COPY.intro),
      change: {
        from: "/signup",
        openScope: main,
        link: SIGNUP_COPY.signInLink,
      },
    },
    signup: {
      path: "/signup",
      marker: mainText(SIGNUP_COPY.intro),
      change: { from: "/login", openScope: main, link: LOGIN_COPY.signUpLink },
    },
    credits: {
      path: "/credits",
      marker: (page: Page): Locator =>
        page
          .getByRole("main")
          .getByRole(...named("heading", CREDITS_COPY.heading)),
      change: {
        from: "/login",
        openScope: sitePanel.open,
        link: CREDITS_COPY.panelLink,
      },
    },
    home,
    library: {
      path: "/library",
      marker: mainLink(seed.quest),
      ownContent: true,
      change: {
        from: "/",
        openScope: sitePanel.open,
        link: LIBRARY_COPY.name,
      },
      dialog: { open: NEW_GRIMOIRE_COPY.open, name: NEW_GRIMOIRE_COPY.title },
    },
    activities: {
      path: "/activities",
      marker: mainLink(ACTIVITIES_COPY.editNamed(seed.activity)),
      ownContent: true,
      change: {
        from: "/",
        openScope: main,
        link: ACTIVITIES_COPY.title,
      },
    },
    "new-activity": {
      path: "/activities/new",
      marker: editorName,
      change: {
        from: "/activities",
        openScope: main,
        link: ACTIVITIES_COPY.addActivity,
      },
    },
    "edit-activity": {
      path: `/activities/${seed.activityId}/edit`,
      marker: editorName,
      change: {
        from: "/activities",
        openScope: main,
        link: ACTIVITIES_COPY.editNamed(seed.activity),
      },
    },
    overview: {
      path: `/grimoires/${seed.questId}`,
      marker: mainItem(seed.task),
      ownContent: true,
      change: { from: "/library", openScope: main, link: seed.quest },
      dialog: {
        open: GRIMOIRE_OVERVIEW_COPY.allPassages.newPassage,
        name: GRIMOIRE_OVERVIEW_COPY.newPassage.title,
      },
    },
    badlands: {
      path: "/badlands",
      marker: mainLink(FIGHTS_COPY.fightOnHome),
      change: {
        from: "/",
        openScope: sitePanel.open,
        link: FIGHTS_COPY.badlands,
      },
    },
    timer: {
      path: "/timer",
      marker: (page: Page): Locator =>
        page.getByRole(...named("combobox", TIMER_COPY.workLabel)),
      change: {
        from: "/",
        openScope: sitePanel.open,
        link: TIMER_COPY.panelLink,
      },
    },
    profile: {
      path: "/profile",
      marker: (page: Page): Locator =>
        page
          .getByRole("main")
          .getByRole(...named("textbox", ACCOUNT_COPY.nameLabel)),
      change: {
        from: "/",
        openScope: sitePanel.open,
        link: PROFILE_COPY.headerLink,
      },
    },
    settings: {
      path: "/settings",
      marker: (page: Page): Locator =>
        page.getByRole(...named("heading", WORKSPACES_COPY.appearance)),
      change: {
        from: "/",
        openScope: sitePanel.open,
        link: SETTINGS_COPY.headerLink,
      },
    },
  };
}

// Pages with shared content expose the account's quest list via Quick Add.
async function checkAccount(page: Page, seed: Seed): Promise<void> {
  const dialog = await quickAdd.open(page);
  try {
    await expect(
      quickAdd.quest(dialog),
      "account check: Quick Add must show the signed-in account's seeded quest",
    ).toHaveValue(seed.quest);
  } finally {
    await quickAdd.close(dialog);
  }
}

async function checkContent(
  page: Page,
  name: PageName,
  target: LighthousePage,
  seed: Seed,
): Promise<void> {
  const marker = target.marker(page);
  await expect(
    marker,
    "page content check: expected the measured page's content",
  ).toBeVisible();
  if (target.ownContent !== true && !SIGNED_OUT_PAGE.safeParse(name).success) {
    await checkAccount(page, seed);
  }
}

export type { Seed };
export { checkContent, lighthousePages, seedPages };
