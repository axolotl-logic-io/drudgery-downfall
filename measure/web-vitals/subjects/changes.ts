import { expect, type Page } from "@playwright/test";
import { essayPanel } from "#measure/web-vitals/browser/essay-panel.ts";
import { logIn } from "#measure/web-vitals/browser/log-in.ts";
import { named } from "#measure/web-vitals/browser/named.ts";
import { waitForOutboxEntriesTo } from "#measure/web-vitals/browser/outbox.ts";
import { click, fill, fillEditable, open } from "#measure/web-vitals/browser/page-actions.ts";
import { expectSignInLinkSent, newSignInLink } from "#measure/web-vitals/browser/sign-in-pages.ts";
import { daysFromNow } from "#measure/web-vitals/data/days-from-now.ts";
import { seedFight } from "#measure/web-vitals/data/fights.ts";
import { fillEssay, LARGE } from "#measure/web-vitals/data/seeded-site.ts";
import { STATEMENT_LABEL_HEADER } from "#measure/web-vitals/site/interaction-header.mts";
import { type AccountData, sampleEssay } from "#samples/account-data.ts";
import { giveLure } from "#samples/lures.ts";
import { GNOME } from "#samples/monsters.ts";
import { t } from "#samples/site-text.ts";
import type { User } from "@/domain/features/accounts/user.ts";
import type { EssayAddress } from "@/domain/features/essays/essay-address.ts";
import { goalPath } from "@/shared/features/goals/goal-path.ts";
import { startFightPath } from "@/shared/features/skirmishes/skirmish-path.ts";
import { essayPath, paragraphPath } from "@/web/shared/features/essays/essay-path.ts";
import { PAGE_CHANGES, seedPageChange } from "./page-changes.ts";

interface Setup {
  readonly page: Page;
  readonly account: User;
  readonly accountData: AccountData;
}

type Perform = () => Promise<void>;

interface ChangeRow {
  readonly name: string;
  readonly prepare: (setup: Setup) => Promise<Perform>;
}

function pageChange(name: keyof typeof PAGE_CHANGES): ChangeRow {
  return {
    name,
    prepare: async ({ page, account, accountData }: Setup) => {
      await logIn(page, account, await seedPageChange(name, accountData));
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

async function largeEssay({ account, accountData }: Setup): Promise<EssayAddress> {
  const { id: goalId } = await accountData.goal("Delta history");
  const address = await sampleEssay(account.id, goalId, "Rivers");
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

async function removeTask({ page, account, accountData }: Setup): Promise<Perform> {
  // The goal's tasks come with it, from `largeAccountData`.
  const { id: goalId } = await accountData.goal("Delta history");
  await logIn(page, account, goalPath(goalId));
  const task = "Water the ferns 1";
  // The goal also has a repeatable task with this name.
  const actions = page
    .getByRole(...named("list", t("passages.kinds.task")))
    .getByRole(...named("button", t("passages.actions", { text: task })));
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
  const { page, account, accountData } = setup;
  await giveLure(account.id, GNOME.id);
  await accountData.task(await accountData.goal(), "Stretch");
  await logIn(page, account, startFightPath("correspondence", GNOME.id));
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

async function requestSignInLink({ page, account }: Setup): Promise<Perform> {
  await open(page, "/login");
  await fill(page.getByRole(...named("textbox", t("login.emailLabel"))), account.email);
  return async (): Promise<void> => {
    await click(page.getByRole(...named("button", t("login.send"))));
    await expectSignInLinkSent(page);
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
  },
  { name: "remove a task", prepare: removeTask },
  pageChange("quick-add-task"),
  {
    ...pageChange("start-goal"),
  },
  pageChange("start-timer"),
  {
    name: "save a paragraph",
    prepare: saveParagraph,
  },
  { name: "add an essay note", prepare: addEssayNote },
  {
    name: "start a fight",
    prepare: startFight,
  },
  { name: "change the account name", prepare: setName },
  {
    name: "ask for a sign-in link",
    prepare: requestSignInLink,
  },
  {
    name: "continue from a sign-in link",
    prepare: continueFromLink,
  },
];

export { CHANGE_ROWS };
