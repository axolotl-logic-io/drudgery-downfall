// The most statements that each action may send before the page renders
// again: the session check, a lock, and the write. Each row opens the
// action's page and answers how to perform it. The grimoires, passages and
// essays are large, so an action that sends a statement for each thing in one
// goes over its limit.
import { expect, type Page } from "@playwright/test";
import { MONDAY } from "@/constants/features/schedules/schedules.ts";
import { ACCOUNT_COPY } from "@/copy/features/accounts/account.ts";
import { LINK_PAGE_COPY, LOGIN_COPY } from "@/copy/features/accounts/login.ts";
import { ESSAY_COPY } from "@/copy/features/essays/essay.ts";
import { FIGHTS_COPY } from "@/copy/features/fights/fights.ts";
import { GRIMOIRE_OVERVIEW_COPY } from "@/copy/features/grimoires/grimoire-overview.ts";
import { PASSAGES_COPY } from "@/copy/features/passages/passages.ts";
import { SCHEDULES_COPY } from "@/copy/features/schedules/schedules.ts";
import type { User } from "@/domain/features/accounts/user.ts";
import type { EssayAddress } from "@/domain/features/essays/essay-address.ts";
import type { PassageAddress } from "@/server/shared/db/grimoire-write-lock.ts";
import { essayPath, paragraphPath } from "@/util/features/essays/essay-path.ts";
import { grimoirePath } from "@/util/features/grimoires/grimoire-path.ts";
import { GNOME } from "../support/fights-test-kit.ts";
import { grimoirePanel } from "../support/parts/grimoire-panel/playwright.ts";
import { syncZoteroPassage } from "../support/parts/zotero/playwright.ts";
import { ACTIONS, seedAction } from "../support/playwright/actions.ts";
import { logIn } from "../support/playwright/log-in.ts";
import { named } from "../support/stable/named.ts";
import {
  check,
  click,
  fill,
  fillEditable,
  open,
} from "../support/stable/playwright.ts";
import {
  savedPassage,
  type TestData,
} from "../support/test-database/data-test-kit.ts";
import { bookBib, zoteroGrimoire } from "../support/zotero/zotero-test-kit.ts";
import { waitForOutboxEntriesTo } from "./outbox-test-kit.ts";
import { formStatus, newSignInLink } from "./sign-in-pages-test-kit.ts";
import { fillEssay, fillTasks, LARGE } from "./statement-budget-seed.ts";

const ACTION_LIMIT = 3;

interface Setup {
  readonly page: Page;
  readonly account: User;
  readonly testData: TestData;
}

// Performs the action and waits for the outcome that the user sees.
type Perform = () => Promise<void>;

interface ActionRow {
  readonly name: string;
  readonly prepare: (setup: Setup) => Promise<Perform>;
  // Only for an action that may send more than ACTION_LIMIT, with the reason.
  readonly exception?: { readonly limit: number; readonly reason: string };
}

function productAction(name: keyof typeof ACTIONS): ActionRow {
  return {
    name,
    prepare: async ({ page, account, testData }: Setup) => {
      await logIn(page, account, await seedAction(name, testData, account.id));
      const { target, outcome } = await ACTIONS[name].prepare(page);
      return async (): Promise<void> => {
        await click(target, { state: "pending" });
        await outcome();
      };
    },
  };
}

// A task passage with many tasks and schedules, in a large grimoire.
async function largeTaskPassage({
  account,
  testData,
}: Setup): Promise<PassageAddress> {
  const { id: grimoireId } = await testData.grimoire("Delta history");
  const { id: passageId } = await savedPassage(account.id, grimoireId, {
    type: "task",
    name: "Rivers",
  });
  const address = { grimoireId, passageId };
  await fillTasks(account, address, LARGE.tasksInEachPassage);
  return address;
}

// An essay with many sections, notes and paragraphs, in a large grimoire.
async function largeEssay({ account, testData }: Setup): Promise<EssayAddress> {
  const { id: grimoireId } = await testData.grimoire("Delta history");
  const { id: essayId } = await savedPassage(account.id, grimoireId, {
    type: "essay",
    name: "Rivers",
  });
  const address = { grimoireId, essayId };
  await fillEssay(account, address, LARGE.tasksInEachPassage);
  return address;
}

async function saveParagraph(setup: Setup): Promise<Perform> {
  const { page, account } = setup;
  await logIn(page, account, paragraphPath(await largeEssay(setup), {}));
  const field = page.getByRole(...named("textbox", ESSAY_COPY.paragraphText));
  await fillEditable(field, "The river rose.");
  return async (): Promise<void> => {
    await click(page.getByRole(...named("button", ESSAY_COPY.save)));
    const count = LARGE.tasksInEachPassage + 1;
    await expect(
      page.getByText(ESSAY_COPY.paragraphPlace(count, count)),
    ).toBeVisible();
  };
}

async function addEssayNote(setup: Setup): Promise<Perform> {
  const { page, account } = setup;
  await logIn(page, account, essayPath(await largeEssay(setup)));
  await grimoirePanel.open(page);
  await grimoirePanel.show(page, "notes");
  await click(page.getByRole(...named("button", ESSAY_COPY.notes.add)));
  await fill(
    page.getByRole(...named("textbox", ESSAY_COPY.notes.field)),
    "Ask about 1801",
  );
  return async (): Promise<void> => {
    await click(page.getByRole(...named("button", ESSAY_COPY.notes.save)));
    const notes = page.getByRole(...named("list", ESSAY_COPY.notes.heading));
    await expect(notes.getByText("Ask about 1801")).toBeVisible();
  };
}

async function pinPassage(setup: Setup): Promise<Perform> {
  const { page, account } = setup;
  const { grimoireId } = await largeTaskPassage(setup);
  await logIn(page, account, grimoirePath(grimoireId));
  return async (): Promise<void> => {
    await click(
      page.getByRole(...named("button", GRIMOIRE_OVERVIEW_COPY.pin("Rivers"))),
    );
    await expect(page.getByRole(...named("heading", "Rivers"))).toBeVisible();
  };
}

async function addSchedule(setup: Setup): Promise<Perform> {
  const { page, account } = setup;
  const { grimoireId, passageId } = await largeTaskPassage(setup);
  await logIn(page, account, grimoirePath(grimoireId, passageId));
  await click(page.getByRole(...named("button", PASSAGES_COPY.settings)));
  const settings = page.getByRole(...named("dialog", PASSAGES_COPY.settings));
  await click(settings.getByRole(...named("button", SCHEDULES_COPY.add)));
  const add = settings.getByRole(...named("form", SCHEDULES_COPY.addForm));
  await fill(add.getByLabel(SCHEDULES_COPY.start), "20:00");
  await fill(add.getByLabel(SCHEDULES_COPY.end), "23:59");
  const [monday] = SCHEDULES_COPY.weekdays[MONDAY];
  await check(add.getByRole(...named("checkbox", monday)));
  return async (): Promise<void> => {
    await click(add.getByRole(...named("button", SCHEDULES_COPY.add)));
    await expect(add).toHaveCount(0);
  };
}

async function startFight(setup: Setup): Promise<Perform> {
  const { page, account, testData } = setup;
  // A fight needs a task to check off.
  await testData.task(await testData.grimoire(), "Stretch");
  await logIn(page, account, "/badlands");
  return async (): Promise<void> => {
    await click(
      page.getByRole(...named("button", FIGHTS_COPY.fightMonster(GNOME.name))),
    );
    await expect(
      page.getByRole(...named("meter", FIGHTS_COPY.meter(GNOME))),
    ).toBeVisible();
  };
}

async function setName({ page, account }: Setup): Promise<Perform> {
  await logIn(page, account, "/profile");
  await fill(
    page.getByRole(...named("textbox", ACCOUNT_COPY.nameLabel)),
    "Waddles",
  );
  return async (): Promise<void> => {
    await click(page.getByRole(...named("button", ACCOUNT_COPY.saveName)));
    await expect(page.getByText(ACCOUNT_COPY.nameSaved)).toBeVisible();
  };
}

async function syncZotero({ page, account }: Setup): Promise<Perform> {
  const { grimoireId, passageId } = await zoteroGrimoire(account, {
    items: [{ bib: bookBib("Roe", "Ferns") }],
    checkable: true,
  });
  await logIn(page, account, grimoirePath(grimoireId, passageId));
  return (): Promise<void> => syncZoteroPassage(page);
}

async function requestSignInLink({ page, account }: Setup): Promise<Perform> {
  await open(page, "/login");
  await fill(
    page.getByRole(...named("textbox", LOGIN_COPY.emailLabel)),
    account.email,
  );
  return async (): Promise<void> => {
    await click(page.getByRole(...named("button", LOGIN_COPY.send)));
    await expect(formStatus(page)).toHaveText(LOGIN_COPY.checkEmail);
    // The site emails the link after its response, and that work counts too.
    await waitForOutboxEntriesTo(account.email, 1);
  };
}

async function continueSignIn({ page, account }: Setup): Promise<Perform> {
  await open(page, await newSignInLink(page, account.email));
  return async (): Promise<void> => {
    await click(page.getByRole(...named("button", LINK_PAGE_COPY.continue)));
    await expect(page).toHaveURL("/");
  };
}

const ACTION_ROWS: readonly ActionRow[] = [
  productAction("check-off-task"),
  productAction("uncheck-task"),
  productAction("increment-tally"),
  productAction("quick-add-task"),
  productAction("start-grimoire"),
  productAction("start-timer"),
  { name: "save a paragraph", prepare: saveParagraph },
  { name: "add an essay note", prepare: addEssayNote },
  { name: "pin a passage", prepare: pinPassage },
  { name: "add a schedule", prepare: addSchedule },
  { name: "start a fight", prepare: startFight },
  { name: "change the account name", prepare: setName },
  {
    name: "sync a Zotero List passage",
    prepare: syncZotero,
    exception: {
      limit: 5,
      reason:
        "it reads before it asks Zotero, then locks and writes the answer",
    },
  },
  { name: "ask for a sign-in link", prepare: requestSignInLink },
  {
    name: "continue from a sign-in link",
    prepare: continueSignIn,
    exception: {
      limit: 9,
      reason: "Better Auth's own check of the link sends 6 of them",
    },
  },
];

export type { ActionRow };
export { ACTION_LIMIT, ACTION_ROWS };
