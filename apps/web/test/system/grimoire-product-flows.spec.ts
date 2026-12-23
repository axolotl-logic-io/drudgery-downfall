import { expect, type Locator, type Page } from "@playwright/test";
import { LINK_PAGE_COPY } from "@/copy/features/accounts/login.ts";
import { GRIMOIRE_MEMBERS_COPY } from "@/copy/features/grimoires/grimoire-members.ts";
import { GRIMOIRE_COPY } from "@/copy/features/grimoires/grimoires.ts";
import { PASSAGES_COPY } from "@/copy/features/passages/passages.ts";
import { QUICK_ADD_COPY } from "@/copy/features/quick-add/quick-add.ts";
import { SITE_COPY } from "@/copy/shared/site.ts";
import type { User } from "@/domain/features/accounts/user.ts";
import type { GrimoireId } from "@/domain/shared/ids.ts";
import { pinPassage } from "@/server/features/passages/passage-pin-writes.ts";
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
import { savedPassage } from "../support/test-database/data-test-kit.ts";
import { signInLinkIn, waitForEmailsTo } from "./outbox-test-kit.ts";

// The name link of the grimoire Overview's pinned Tasks passage.
function tasksLink(page: Page): Locator {
  return page
    .getByRole(...named("region", PASSAGES_COPY.kinds.task))
    .getByRole(...named("link", PASSAGES_COPY.kinds.task));
}

// A new passage in the grimoire, pinned on its Overview after its Tasks
// passage.
async function pinnedPassage(
  owner: User,
  grimoireId: GrimoireId,
  input: Parameters<typeof savedPassage>[2],
): Promise<void> {
  const passage = await savedPassage(owner.id, grimoireId, input);
  expect(await pinPassage(owner.id, grimoireId, passage.id, true)).toBe(
    "saved",
  );
}

test.describe("grimoire workflows", () => {
  test("a person invited by email opens the grimoire from the link, and still sees it after a reload", async ({
    account,
    newDevice,
    otherAccount,
    page,
    testData,
  }) => {
    const grimoire = await testData.grimoire("Shared garden");
    await logIn(page, account, `/grimoires/${grimoire.id}`);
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
    await expect(joinedPage).toHaveURL(`/grimoires/${grimoire.id}`);
    const heading = joinedPage.getByRole(
      ...named("heading", grimoire.name, { level: 1 }),
    );
    await expect(heading).toBeVisible();
    await revisit(joinedPage, "reload");
    await expect(heading).toBeVisible();
  });

  test("a task added with Quick Add is saved in the chosen passage, and not in Tasks", async ({
    account,
    page,
    testData,
  }) => {
    const grimoire = await testData.grimoire("Pottery");
    await pinnedPassage(account, grimoire.id, {
      name: "Sketches",
      type: "task",
    });
    const note = "Sketch the blue bowl";
    await logIn(page, account, `/grimoires/${grimoire.id}`);
    const dialog = await quickAdd.open(page);
    await quickAdd.add(dialog, note, "Sketches");
    const add = quickAdd.submitButton(dialog);
    await expect(dialog.getByRole("status")).toHaveText(
      QUICK_ADD_COPY.savedToPassage(grimoire.name, "Sketches"),
    );
    await expect(add).toBeEnabled();
    await revisit(page, "reload");
    const sketches = page.getByRole(...named("list", "Sketches"));
    await expect(sketches.getByText(note, { exact: true })).toHaveCount(1);
    const tasks = page.getByRole(...named("list", PASSAGES_COPY.kinds.task));
    await expect(tasks.getByText(note, { exact: true })).toHaveCount(0);
  });

  test("a task moved to another passage leaves the first, and is in the second after a reload", async ({
    account,
    page,
    testData,
  }) => {
    const grimoire = await testData.grimoire("Travel");
    const task = await testData.task(grimoire, "Renew the passport");
    await pinnedPassage(account, grimoire.id, {
      name: "Errands",
      type: "task",
    });
    await logIn(page, account, `/grimoires/${grimoire.id}`);
    const header = page.getByRole("banner");
    const status = header.getByText("Active", { exact: true });
    const settings = header.getByRole(
      ...named("button", GRIMOIRE_COPY.settings),
    );
    await expect(
      page.getByRole(...named("heading", grimoire.name)),
    ).toHaveCount(1);
    await expect(settings).toBeVisible();
    await expect(status).toHaveCount(0);
    await expect(header.getByText("Private", { exact: true })).toHaveCount(0);
    await click(tasksLink(page));
    // The overview shows the same Tasks passage and row, so the passage page
    // must have replaced it before the row's menu opens, or the menu goes with
    // it.
    const back = page
      .getByRole(...named("navigation", SITE_COPY.breadcrumbs))
      .getByRole(...named("link", grimoire.name));
    await expect(back).toBeVisible();
    await expect(settings).toHaveCount(0);
    const tasks = page.getByRole(...named("list", PASSAGES_COPY.kinds.task));
    const taskRow = tasks.getByRole("listitem").filter({ hasText: task.text });
    const actions = taskRow.getByRole(
      ...named("button", PASSAGES_COPY.actions(task.text)),
    );
    await click(actions);
    await click(page.getByRole(...named("menuitem", PASSAGES_COPY.move.menu)));

    const move = page.getByRole(...named("dialog", PASSAGES_COPY.move.title));
    await select(
      move.getByRole(...named("combobox", PASSAGES_COPY.fields.passage)),
      {
        label: "Errands",
      },
    );
    await click(move.getByRole(...named("button", PASSAGES_COPY.move.title)));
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
