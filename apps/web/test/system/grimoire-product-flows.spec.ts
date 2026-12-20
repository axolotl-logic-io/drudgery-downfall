import { expect, type Locator, type Page } from "@playwright/test";
import { pinPassage } from "@/server/writes/passages/passage-pin-store.ts";
import { savePassage } from "@/server/writes/passages/passage-store.ts";
import type { User } from "@/shared/contracts/accounts/user.ts";
import type { GrimoireId } from "@/shared/domain/ids.ts";
import { GRIMOIRE_MEMBERS_COPY } from "@/shared/presentation/copy/grimoire-members.ts";
import { GRIMOIRE_STATUS_COPY } from "@/shared/presentation/copy/grimoire-status.ts";
import { GRIMOIRE_COPY } from "@/shared/presentation/copy/grimoires.ts";
import { LINK_PAGE_COPY } from "@/shared/presentation/copy/login.ts";
import { PASSAGES_COPY } from "@/shared/presentation/copy/passages.ts";
import { QUICK_ADD_COPY } from "@/shared/presentation/copy/quick-add.ts";
import { SITE_COPY } from "@/shared/presentation/copy/site.ts";
import { quickAdd } from "../support/parts/quick-add/playwright.ts";
import { test } from "../support/playwright/fixtures.ts";
import { logIn } from "../support/playwright/log-in.ts";
import { named } from "../support/stable/named.ts";
import {
  click,
  fill,
  open,
  revisit,
  select,
} from "../support/stable/playwright.ts";
import { requireTestCondition } from "../support/test-condition.ts";
import { signInLinkIn, waitForEmailsTo } from "./outbox.ts";

// The name link of the quest Overview's pinned Tasks list.
function tasksLink(page: Page): Locator {
  return page
    .getByRole(...named("region", PASSAGES_COPY.kinds.task))
    .getByRole(...named("link", PASSAGES_COPY.kinds.task));
}

// A new list in the quest, pinned on its Overview after its Tasks list.
async function pinnedPassage(
  owner: User,
  questId: GrimoireId,
  input: Parameters<typeof savePassage>[2],
): Promise<void> {
  const list = await savePassage(owner.id, questId, input);
  requireTestCondition(
    typeof list === "object" && "id" in list,
    `${input.name} was made`,
  );
  expect(await pinPassage(owner.id, questId, list.id, true)).toBe("saved");
}

test.describe("quest workflows", () => {
  test("use_case_join_grimoire_by_link", async ({
    account,
    newDevice,
    otherAccount,
    page,
    testData,
  }) => {
    const quest = await testData.quest("Shared garden");
    await logIn(page, account, `/grimoires/${quest.id}`);
    const header = page.getByRole("banner");
    const members = header.getByRole(
      ...named("link", GRIMOIRE_MEMBERS_COPY.heading),
    );
    await click(members);
    await fill(
      page.getByRole(...named("textbox", GRIMOIRE_MEMBERS_COPY.emailLabel)),
      otherAccount.email,
    );
    await expect(members).toHaveCount(0);
    await click(
      page.getByRole(...named("button", GRIMOIRE_MEMBERS_COPY.invite)),
    );
    const [email] = await waitForEmailsTo(otherAccount.email, 1);
    const invitee = await newDevice();
    const joinedPage = await invitee.newPage();
    await open(joinedPage, signInLinkIn(email));
    const accept = joinedPage.getByRole(
      ...named("button", LINK_PAGE_COPY.continue),
    );
    await click(accept);
    await expect(joinedPage).toHaveURL(`/grimoires/${quest.id}`);
    const heading = joinedPage.getByRole(
      ...named("heading", quest.name, { level: 1 }),
    );
    await expect(heading).toBeVisible();
    await revisit(joinedPage, "reload");
    await expect(heading).toBeVisible();
  });

  test("use_case_quick_add", async ({ account, page, testData }) => {
    const quest = await testData.quest("Pottery");
    await pinnedPassage(account, quest.id, {
      name: "Sketches",
      type: "quick-note",
    });
    const note = "Sketch the blue bowl";
    await logIn(page, account, `/grimoires/${quest.id}`);
    const dialog = await quickAdd.open(page);
    await quickAdd.add(dialog, note, "Sketches");
    const add = quickAdd.submitButton(dialog);
    await expect(dialog.getByRole("status")).toHaveText(
      QUICK_ADD_COPY.savedToPassage(quest.name, "Sketches"),
    );
    await expect(add).toBeEnabled();
    await revisit(page, "reload");
    const sketches = page.getByRole(...named("list", "Sketches"));
    await expect(sketches.getByText(note, { exact: true })).toHaveCount(1);
    const tasks = page.getByRole(...named("list", PASSAGES_COPY.kinds.task));
    await expect(tasks.getByText(note, { exact: true })).toHaveCount(0);
  });

  test("use_case_grimoire_passages", async ({ account, page, testData }) => {
    const quest = await testData.quest("Travel");
    const task = await testData.task(quest, "Renew the passport");
    await pinnedPassage(account, quest.id, { name: "Errands", type: "task" });
    await logIn(page, account, `/grimoires/${quest.id}`);
    const header = page.getByRole("banner");
    const status = header.getByText(GRIMOIRE_STATUS_COPY.labels.active, {
      exact: true,
    });
    const settings = header.getByRole(
      ...named("button", GRIMOIRE_COPY.settings),
    );
    await expect(page.getByRole(...named("heading", quest.name))).toHaveCount(
      1,
    );
    await expect(settings).toBeVisible();
    await expect(status).toHaveCount(0);
    await expect(header.getByText("Private", { exact: true })).toHaveCount(0);
    await click(tasksLink(page));
    // The overview shows the same Tasks list and row, so the list page must
    // have replaced it before the row's menu opens, or the menu goes with it.
    const back = page
      .getByRole(...named("navigation", SITE_COPY.breadcrumbs))
      .getByRole(...named("link", quest.name));
    await expect(back).toBeVisible();
    await expect(settings).toHaveCount(0);
    const tasks = page.getByRole(...named("list", PASSAGES_COPY.kinds.task));
    const taskRow = tasks.getByRole("listitem").filter({ hasText: task.text });
    const actions = taskRow.getByRole(
      ...named("button", PASSAGES_COPY.actions("task")),
    );
    await click(actions);
    await click(
      page.getByRole(...named("menuitem", PASSAGES_COPY.move("task").menu)),
    );

    const move = page.getByRole(
      ...named("dialog", PASSAGES_COPY.move("task").title),
    );
    await select(
      move.getByRole(...named("combobox", PASSAGES_COPY.fields.list)),
      {
        label: "Errands",
      },
    );
    await click(
      move.getByRole(...named("button", PASSAGES_COPY.move("task").title)),
    );
    await expect(taskRow).toHaveCount(0);
    await click(back);
    await expect(settings).toBeVisible();
    const errands = page.getByRole(...named("list", "Errands"));
    const moved = errands.getByText(task.text, { exact: true });
    await expect(moved).toBeVisible();
    await revisit(page, "reload");
    await expect(moved).toHaveCount(1);
    await expect(taskRow).toHaveCount(0);
  });
});
