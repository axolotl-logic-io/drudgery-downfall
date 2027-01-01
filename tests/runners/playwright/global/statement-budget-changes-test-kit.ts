import { expect, type Page } from "@playwright/test";
import { STATEMENT_LABEL_HEADER } from "#scripts/test-env/statement-report.mts";
import { logIn } from "#tests/runners/playwright/shared/log-in-test-kit.ts";
import { waitForOutboxEntriesTo } from "#tests/runners/playwright/shared/outbox-test-kit.ts";
import {
  PAGE_CHANGES,
  seedPageChange,
} from "#tests/runners/playwright/shared/page-changes-test-kit.ts";
import { essayPanel } from "#tests/runners/playwright/shared/parts/essay-panel/playwright.ts";
import { syncZoteroPassage } from "#tests/runners/playwright/shared/parts/zotero/playwright.ts";
import {
  formStatus,
  newSignInLink,
} from "#tests/runners/playwright/shared/sign-in-pages-test-kit.ts";
import {
  click,
  fill,
  fillEditable,
  open,
} from "#tests/runners/playwright/shared/stable/playwright.ts";
import { GNOME } from "#tests/shared/fight-view-test-kit.ts";
import { t } from "#tests/shared/site-text.ts";
import { named } from "#tests/shared/stable/named.ts";
import { type TestData, testEssay } from "#tests/shared/test-database/data-test-kit.ts";
import { daysFromNow } from "#tests/shared/test-database/days-from-now-test-kit.ts";
import { startingPassages } from "#tests/shared/test-database/page-reads-test-kit.ts";
import { seedFight } from "#tests/shared/test-database/stored-fight-test-kit.ts";
import { bookBib, zoteroGoal } from "#tests/shared/zotero/zotero-test-kit.ts";
import type { User } from "@/domain/features/accounts/user.ts";
import type { EssayAddress } from "@/domain/features/essays/essay-address.ts";
import type { PassageAddress } from "@/server/shared/db/goal-write-lock.ts";
import { SIGN_IN_LINK_MINUTES } from "@/shared/constants/accounts.ts";
import { goalPath } from "@/shared/features/goals/goal-path.ts";
import { startFightPath } from "@/shared/features/skirmishes/skirmish-path.ts";
import { essayPath, paragraphPath } from "@/web/shared/features/essays/essay-path.ts";
import { fillEssay, LARGE } from "./seeded-site-test-kit.ts";

const CHANGE_LIMIT = 3;
// Saving what someone did, after the answer.
const AFTER_ANSWER_LIMIT = 2;

interface Setup {
  readonly page: Page;
  readonly account: User;
  readonly testData: TestData;
}

type Perform = () => Promise<void>;

interface LimitException {
  readonly limit: number;
  readonly reason: string;
}

interface ChangeRow {
  readonly name: string;
  readonly prepare: (setup: Setup) => Promise<Perform>;
  readonly exception?: LimitException;
  readonly afterAnswerException?: LimitException;
}

function pageChange(name: keyof typeof PAGE_CHANGES): ChangeRow {
  return {
    name,
    prepare: async ({ page, account, testData }: Setup) => {
      await logIn(page, account, await seedPageChange(name, testData, account));
      const { target, outcome } = await PAGE_CHANGES[name].prepare(page);
      return async (): Promise<void> => {
        await click(target);
        await outcome();
      };
    },
  };
}

function squareChange(name: "check-off-task" | "uncheck-task"): ChangeRow {
  const { prepare } = pageChange(name);
  return {
    name,
    prepare: async (setup: Setup) => {
      const perform = await prepare(setup);
      return async (): Promise<void> => {
        const answer = setup.page.waitForResponse((response) => {
          const request = response.request();
          return request.method() === "POST" && STATEMENT_LABEL_HEADER in request.headers();
        });
        await perform();
        await (await answer).finished();
      };
    },
  };
}

/** The goal's tasks come with it, from `largeTestData`. */
async function largeTaskPassage({ account, testData }: Setup): Promise<PassageAddress> {
  const { id: goalId } = await testData.goal("Delta history");
  const {
    tasks: { id: passageId },
  } = await startingPassages(account.id, goalId);
  return { goalId, passageId };
}

async function largeEssay({ account, testData }: Setup): Promise<EssayAddress> {
  const { id: goalId } = await testData.goal("Delta history");
  const address = await testEssay(account.id, goalId, "Rivers");
  await fillEssay(account, address, LARGE);
  return address;
}

async function saveParagraph(setup: Setup): Promise<Perform> {
  const { page, account } = setup;
  await logIn(page, account, paragraphPath(await largeEssay(setup), { place: { kind: "end" } }));
  const field = page.getByRole(...named("textbox", t("essay.paragraphText")));
  await fillEditable(field, "The river rose.");
  return async (): Promise<void> => {
    await click(page.getByRole(...named("button", t("essay.save"))));
    const count = LARGE.items + 1;
    await expect(page.getByText(t("essay.paragraphPlace", { place: count, count }))).toBeVisible();
  };
}

async function addEssayNote(setup: Setup): Promise<Perform> {
  const { page, account } = setup;
  await logIn(page, account, essayPath(await largeEssay(setup)));
  await essayPanel.open(page);
  await essayPanel.show(page, "notes");
  await click(page.getByRole(...named("button", t("essay.notes.add"))));
  await fill(page.getByRole(...named("textbox", t("essay.notes.field"))), "Ask about 1801");
  return async (): Promise<void> => {
    await click(page.getByRole(...named("button", t("essay.notes.save"))));
    const notes = page.getByRole(...named("list", t("essay.notes.heading")));
    await expect(notes.getByText("Ask about 1801")).toBeVisible();
  };
}

async function pinPassage(setup: Setup): Promise<Perform> {
  const { page, account } = setup;
  const { goalId } = await largeTaskPassage(setup);
  const name = "Rivers";
  await testEssay(account.id, goalId, name);
  await logIn(page, account, goalPath(goalId));
  return async (): Promise<void> => {
    await click(page.getByRole(...named("button", t("goalOverview.pin", { name }))));
    await expect(page.getByRole(...named("heading", name))).toBeVisible();
  };
}

async function removeTask(setup: Setup): Promise<Perform> {
  const { page, account } = setup;
  const { goalId, passageId } = await largeTaskPassage(setup);
  await logIn(page, account, goalPath(goalId, passageId));
  const task = "Water the ferns 1";
  const actions = page.getByRole(...named("button", t("passages.actions", { text: task })));
  await click(actions);
  return async (): Promise<void> => {
    await click(page.getByRole(...named("menuitem", t("taskWords.removeTask"))));
    await expect(actions).toHaveCount(0);
  };
}

async function uncheckDuringFight(setup: Setup): Promise<Perform> {
  await seedFight(setup.account, GNOME.id, daysFromNow(-1));
  return await squareChange("uncheck-task").prepare(setup);
}

async function startFight(setup: Setup): Promise<Perform> {
  const { page, account, testData } = setup;
  await testData.task(await testData.goal(), "Stretch");
  await logIn(page, account, startFightPath("correspondence", GNOME.id));
  await fill(page.getByRole(...named("textbox", t("skirmish.nicknameLabel"))), "Dipper");
  return async (): Promise<void> => {
    await click(page.getByRole(...named("button", t("skirmish.start"))));
    await expect(
      page.getByRole(...named("meter", t("fights.meter", { monster: GNOME.name }))),
    ).toBeVisible();
  };
}

async function setName({ page, account }: Setup): Promise<Perform> {
  await logIn(page, account, "/settings");
  await fill(page.getByRole(...named("textbox", t("account.nameLabel"))), "Waddles");
  return async (): Promise<void> => {
    await click(page.getByRole(...named("button", t("account.saveName"))));
    await expect(page.getByText(t("account.nameSaved"))).toBeVisible();
  };
}

async function syncZotero({ page, account }: Setup): Promise<Perform> {
  const { goalId, passageId } = await zoteroGoal(account, {
    items: [{ bib: bookBib("Roe", "Ferns") }],
    checkable: true,
  });
  await logIn(page, account, goalPath(goalId, passageId));
  return (): Promise<void> => syncZoteroPassage(page);
}

async function requestSignInLink({ page, account }: Setup): Promise<Perform> {
  await open(page, "/login");
  await fill(page.getByRole(...named("textbox", t("login.emailLabel"))), account.email);
  return async (): Promise<void> => {
    await click(page.getByRole(...named("button", t("login.send"))));
    await expect(formStatus(page)).toHaveText(
      t("login.checkEmail", { minutes: SIGN_IN_LINK_MINUTES }),
    );
    await waitForOutboxEntriesTo(account.email, 1);
  };
}

async function continueFromLink({ page, account }: Setup): Promise<Perform> {
  await open(page, await newSignInLink(page, account.email));
  return async (): Promise<void> => {
    await click(page.getByRole(...named("button", t("linkPage.continue"))));
    await expect(page).toHaveURL("/");
  };
}

const CHANGE_ROWS: readonly ChangeRow[] = [
  squareChange("check-off-task"),
  squareChange("uncheck-task"),
  {
    name: "uncheck a task during a fight",
    prepare: uncheckDuringFight,
    exception: {
      limit: 4,
      reason: "only a replay of the fight can tell whether it has ended",
    },
  },
  { name: "remove a task", prepare: removeTask },
  pageChange("increment-tally"),
  pageChange("quick-add-task"),
  {
    ...pageChange("start-goal"),
    exception: {
      limit: 4,
      reason: "it fills the goal only once the limit on active goals lets it start",
    },
  },
  pageChange("start-timer"),
  {
    name: "save a paragraph",
    prepare: saveParagraph,
    exception: {
      limit: 4,
      reason: "it locks the essay before it reads the text and citations",
    },
  },
  { name: "add an essay note", prepare: addEssayNote },
  { name: "pin a passage", prepare: pinPassage },
  {
    name: "start a fight",
    prepare: startFight,
    exception: {
      limit: 4,
      reason: "it locks the account before it replays what the person did",
    },
  },
  { name: "change the account name", prepare: setName },
  {
    name: "sync a Zotero List passage",
    prepare: syncZotero,
    exception: {
      limit: 5,
      reason: "it reads before it asks Zotero, then locks and writes the answer",
    },
  },
  {
    name: "ask for a sign-in link",
    prepare: requestSignInLink,
    afterAnswerException: {
      limit: 3,
      reason: "it saves the link, and counts the request and the email",
    },
  },
  {
    name: "continue from a sign-in link",
    prepare: continueFromLink,
    exception: {
      limit: 9,
      reason: "Better Auth's own check of the link sends 6 of them",
    },
  },
];

export { AFTER_ANSWER_LIMIT, CHANGE_LIMIT, CHANGE_ROWS };
