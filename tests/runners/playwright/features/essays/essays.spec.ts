import { expect } from "@playwright/test";
import { test } from "#tests/runners/playwright/shared/fixtures.ts";
import { logIn } from "#tests/runners/playwright/shared/log-in-test-kit.ts";
import { essayPanel } from "#tests/runners/playwright/shared/parts/essay-panel/playwright.ts";
import {
  click,
  fillEditable,
  open,
  revisit,
} from "#tests/runners/playwright/shared/stable/playwright.ts";
import { requireTestCondition } from "#tests/shared/condition-test-kit.ts";
import { t } from "#tests/shared/site-text.ts";
import { named } from "#tests/shared/stable/named.ts";
import { testEssay } from "#tests/shared/test-database/data-test-kit.ts";
import { readEssayOutline } from "#tests/shared/test-database/page-reads-test-kit.ts";
import { changeOutline } from "@/server/features/essays/essay-writes.ts";
import { saveParagraph } from "@/server/features/essays/paragraph-writes.ts";
import { essayPath } from "@/web/shared/features/essays/essay-path.ts";

const TITLE = "Rivers Remembered";

test.describe("essays", () => {
  test("paragraphs can be inserted, split, joined and deleted, and leaving with unsaved words asks first", async ({
    account,
    page,
    testData,
  }) => {
    const goal = await testData.goal("Delta history");
    const address = await testEssay(account.id, goal.id, TITLE);
    await changeOutline(account.id, address, {
      place: { kind: "end" },
      kind: "add",
      node: { kind: "section", name: "Downstream" },
    });
    const [section] = (await readEssayOutline(account.id, address)).nodes;
    requireTestCondition(section !== undefined, "Section not created");
    const downstream = await saveParagraph(account.id, address, {
      place: { kind: "end" },
      text: "The levees held.",
    });
    requireTestCondition(
      downstream.kind === "saved" && downstream.current !== undefined,
      "Paragraph not created",
    );
    await changeOutline(account.id, address, {
      kind: "move",
      id: downstream.current.id,
      to: { parentId: section.id },
    });

    await logIn(page, account);
    await open(page, essayPath(address));
    await click(
      page.getByRole(...named("button", t("essay.actions", { node: "The levees held." }))),
    );
    await click(page.getByRole(...named("menuitem", t("essay.insertAfter"))));

    const field = page.getByRole(...named("textbox", t("essay.paragraphText")));
    const save = page.getByRole(...named("button", t("essay.save")));
    const previous = page.getByRole(...named("button", t("essay.previous")));
    const next = page.getByRole(...named("button", t("essay.next")));
    const outline = page
      .getByRole(...named("navigation", t("site.breadcrumbs")))
      .getByRole(...named("link", TITLE));
    const join = page.getByRole(...named("button", t("essay.join")));
    const panel = page.getByRole(...named("complementary", t("essayPanel.label")));
    const rows = page.getByRole(...named("list", t("essay.outline")));
    await expect(page.getByRole(...named("heading", "Downstream"))).toBeVisible();
    await expect(field).toBeFocused();
    await fillEditable(field, "Flood marks remained.\n\nThe river turned.");
    await click(save);
    await expect(field).toHaveText("Flood marks remained.");
    await expect(page.getByText("¶ 2 / 3")).toBeVisible();
    await expect(field).toBeFocused();
    await click(next);
    await expect(field).toHaveText("The river turned.");
    await expect(field).toBeFocused();
    await expect(next).toBeDisabled();
    await test.step("a reload leaves focus alone", async () => {
      await revisit(page, "reload");
      await expect(field).toHaveText("The river turned.");
      await expect(field).not.toBeFocused();
    });

    await fillEditable(field, "The river turned west.");
    await click(join);
    await expect(field).toHaveText("Flood marks remained. The river turned west.");
    await expect(join).toHaveCount(1);
    await click(previous);
    await expect(field).toHaveText("The levees held.");
    await expect(join).toHaveCount(0);
    await expect(previous).toBeDisabled();
    await fillEditable(field, "The levees held overnight.");
    await click(outline);
    const leave = page.getByRole(...named("dialog", t("essay.unsaved")));
    await expect(leave).toBeVisible();
    await click(leave.getByRole(...named("button", t("essay.keepWriting"))));
    await expect(field).toHaveText("The levees held overnight.");
    await click(outline);
    await click(leave.getByRole(...named("button", t("essay.saveAndLeave"))));
    await expect(rows.getByText(t("essay.paragraphs", { count: 2 }))).toBeVisible();
    await essayPanel.open(page);
    await expect(panel.getByText(t("essay.words", { count: 11 }))).toBeVisible();
    await click(page.getByRole(...named("link", "The levees held overnight.")));
    await expect(field).toHaveText("The levees held overnight.");

    await fillEditable(field, "A draft I will discard.");
    await revisit(page, "back");
    await expect(leave).toBeVisible();
    await click(leave.getByRole(...named("button", t("essay.discard"))));
    await expect(panel.getByText(t("essay.words", { count: 11 }))).toBeVisible();

    await click(page.getByRole(...named("link", "The levees held overnight.")));
    await fillEditable(field, "");
    // The open panel lies over the Save button.
    await essayPanel.close(page);
    await click(save);
    await expect(rows.getByText(t("essay.paragraphs", { count: 1 }))).toBeVisible();
    await essayPanel.open(page);
    await expect(panel.getByText(t("essay.words", { count: 7 }))).toBeVisible();
    await click(page.getByRole(...named("link", t("essay.write"))));
    await expect(field).toHaveText("Flood marks remained. The river turned west.");
  });
});
