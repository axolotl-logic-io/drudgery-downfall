import { expect, type Locator, type Page } from "@playwright/test";
import type { User } from "@/accounts/users-store.ts";
import type { QuestId } from "@/ids.ts";
import { pinList } from "@/lists/list-pin-store.ts";
import { saveList } from "@/lists/list-store.ts";
import { CADENCE_COPY } from "@/ui/copy/cadence.ts";
import { EDITABLE_LIST_COPY } from "@/ui/copy/editable-list.ts";
import { LISTS_COPY } from "@/ui/copy/lists.ts";
import { LINK_PAGE_COPY } from "@/ui/copy/login.ts";
import { QUEST_MEMBERS_COPY } from "@/ui/copy/quest-members.ts";
import { QUEST_OVERVIEW_COPY } from "@/ui/copy/quest-overview.ts";
import { QUICK_ADD_COPY } from "@/ui/copy/quick-add.ts";
import { SITE_COPY } from "@/ui/copy/site.ts";
import { TIMER_COPY } from "@/ui/copy/timer.ts";
import { questPanel } from "../support/parts/quest-panel/playwright.ts";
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
    .getByRole(...named("region", LISTS_COPY.types.task))
    .getByRole(...named("link", LISTS_COPY.types.task));
}

// A new list in the quest, pinned on its Overview after its Tasks list.
async function pinnedList(
  owner: User,
  questId: QuestId,
  input: Parameters<typeof saveList>[2],
): Promise<void> {
  const list = await saveList(owner.id, questId, input);
  requireTestCondition(
    typeof list === "object" && "id" in list,
    `${input.name} was made`,
  );
  expect(await pinList(owner.id, questId, list.id, true)).toBe("saved");
}

test.describe("quest workflows", () => {
  test("use_case_join_quest_by_link", async ({
    account,
    newDevice,
    otherAccount,
    page,
    testData,
  }) => {
    const quest = await testData.quest("Shared garden");
    await logIn(page, account, `/quests/${quest.id}`);
    await click(page.getByRole(...named("link", QUEST_MEMBERS_COPY.heading)));
    await fill(
      page.getByRole(...named("textbox", QUEST_MEMBERS_COPY.emailLabel)),
      otherAccount.email,
    );
    await click(page.getByRole(...named("button", QUEST_MEMBERS_COPY.invite)));
    const [email] = await waitForEmailsTo(otherAccount.email, 1);
    const invitee = await newDevice();
    const joinedPage = await invitee.newPage();
    await open(joinedPage, signInLinkIn(email));
    const accept = joinedPage.getByRole(
      ...named("button", LINK_PAGE_COPY.continue),
    );
    await click(accept);
    await expect(joinedPage).toHaveURL(`/quests/${quest.id}`);
    const heading = joinedPage.getByRole(
      ...named("heading", quest.name, { level: 1 }),
    );
    await expect(heading).toBeVisible();
    await revisit(joinedPage, "reload");
    await expect(heading).toBeVisible();
  });

  test("use_case_quick_add", async ({ account, page, testData }) => {
    const quest = await testData.quest("Pottery");
    await pinnedList(account, quest.id, {
      name: "Sketches",
      type: "quick-note",
    });
    const note = "Sketch the blue bowl";
    await logIn(page, account, `/quests/${quest.id}`);
    const dialog = await quickAdd.open(page);
    await quickAdd.add(dialog, note, "Sketches");
    const add = quickAdd.submitButton(dialog);
    await expect(dialog.getByRole("status")).toHaveText(
      QUICK_ADD_COPY.savedToList(quest.name, "Sketches"),
    );
    await expect(add).toBeEnabled();
    await revisit(page, "reload");
    const sketches = page.getByRole(...named("list", "Sketches"));
    await expect(sketches.getByText(note, { exact: true })).toHaveCount(1);
    const tasks = page.getByRole(...named("list", LISTS_COPY.types.task));
    await expect(tasks.getByText(note, { exact: true })).toHaveCount(0);
  });

  test("use_case_quest_lists", async ({ account, page, testData }) => {
    const quest = await testData.quest("Travel");
    const task = await testData.task(quest, "Renew the passport");
    await pinnedList(account, quest.id, { name: "Errands", type: "task" });
    await logIn(page, account, `/quests/${quest.id}`);
    await click(tasksLink(page));
    // The overview shows the same Tasks list and row, so the list page must
    // have replaced it before the row's menu opens, or the menu goes with it.
    const back = page
      .getByRole(...named("navigation", SITE_COPY.breadcrumbs))
      .getByRole(...named("link", quest.name));
    await expect(back).toBeVisible();
    const tasks = page.getByRole(...named("list", LISTS_COPY.types.task));
    const taskRow = tasks.getByRole("listitem").filter({ hasText: task.text });
    const actions = taskRow.getByRole(
      ...named("button", LISTS_COPY.actions("task")),
    );
    await click(actions);
    await click(
      page.getByRole(...named("menuitem", LISTS_COPY.move("task").menu)),
    );

    const move = page.getByRole(
      ...named("dialog", LISTS_COPY.move("task").title),
    );
    await select(move.getByRole(...named("combobox", LISTS_COPY.fields.list)), {
      label: "Errands",
    });
    await click(
      move.getByRole(...named("button", LISTS_COPY.move("task").title)),
    );
    await expect(taskRow).toHaveCount(0);
    await click(back);
    const errands = page.getByRole(...named("list", "Errands"));
    const moved = errands.getByText(task.text, { exact: true });
    await expect(moved).toBeVisible();
    await revisit(page, "reload");
    await expect(moved).toHaveCount(1);
    await expect(taskRow).toHaveCount(0);
  });

  test("use_case_recurring_tasks", async ({ account, page, testData }) => {
    const quest = await testData.quest("Garden");
    const task = await testData.task(quest, "Water the beans");
    await logIn(page, account, `/quests/${quest.id}`);

    const title = LISTS_COPY.editListItem("task");
    const editor = page.getByRole(...named("dialog", title));
    await click(
      page.getByRole(
        ...named("button", EDITABLE_LIST_COPY.edit(title, task.text)),
      ),
    );
    const updated = "Water the garden";
    await fill(editor.getByRole("textbox"), updated);
    await click(editor.getByRole(...named("button", "Repeat: One-off")));
    await click(page.getByRole(...named("menuitemradio", "Repeat weekly")));
    await click(editor.getByRole(...named("button", LISTS_COPY.saveEdit)));
    await expect(editor).toBeHidden();

    const tasks = page.getByRole(...named("list", LISTS_COPY.types.task));
    const row = tasks.getByRole("listitem").filter({ hasText: updated });
    const repeat = row.getByRole(
      ...named("img", CADENCE_COPY.repeats("weekly")),
    );
    await expect(repeat).toBeVisible();
    await revisit(page, "reload");
    await expect(repeat).toBeVisible();
    await expect(tasks.getByText(task.text, { exact: true })).toHaveCount(0);

    await click(
      row.getByRole(
        ...named("button", EDITABLE_LIST_COPY.edit(title, updated)),
      ),
    );
    await expect(editor.getByRole("textbox")).toHaveValue(updated);
    await click(editor.getByRole(...named("button", "Repeat: Weekly")));
    await expect(
      page.getByRole(...named("menuitemradio", "Repeat weekly")),
    ).toBeChecked();
    await click(page.getByRole(...named("menuitemradio", "One-off")));
    await click(editor.getByRole(...named("button", LISTS_COPY.saveEdit)));
    await expect(editor).toBeHidden();
    await expect(row).toBeVisible();
    await expect(repeat).toHaveCount(0);

    await click(page.getByRole(...named("button", LISTS_COPY.undo)));
    await expect(repeat).toBeVisible();
  });

  test("use_case_quest_panel", async ({ account, page, testData }) => {
    const quest = await testData.quest("Garden");
    await testData.task(quest, "Water the beans");
    await logIn(page, account, `/quests/${quest.id}`);
    await questPanel.open(page);
    const panel = page.getByRole(
      ...named("dialog", QUEST_OVERVIEW_COPY.panel.label),
    );
    await expect(
      panel.getByRole(...named("button", TIMER_COPY.start)),
    ).toBeVisible();
    await expect(panel.getByRole("tablist")).toHaveCount(0);

    await click(tasksLink(page));
    await expect(
      page
        .getByRole(...named("navigation", SITE_COPY.breadcrumbs))
        .getByRole(...named("link", quest.name)),
    ).toBeVisible();
    await expect(
      panel.getByRole(...named("button", TIMER_COPY.start)),
    ).toBeVisible();
    await expect(panel.getByRole("tablist")).toHaveCount(0);

    await open(page, `/quests/${quest.id}?section=members`);
    await expect(
      page.getByRole(...named("heading", QUEST_MEMBERS_COPY.heading)),
    ).toBeVisible();
    await expect(panel).toBeHidden();

    await questPanel.open(page);
    await expect(
      panel.getByRole(...named("button", TIMER_COPY.start)),
    ).toBeVisible();
    await expect(panel.getByRole("tablist")).toHaveCount(0);
  });
});
