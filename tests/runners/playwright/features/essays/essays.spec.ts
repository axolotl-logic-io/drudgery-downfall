import { expect } from "@playwright/test";
import { test } from "#tests/runners/playwright/shared/fixtures.ts";
import { logIn } from "#tests/runners/playwright/shared/log-in-test-kit.ts";
import {
  click,
  fillEditable,
  open,
  revisit,
} from "#tests/runners/playwright/shared/stable/playwright.ts";
import { requireTestCondition } from "#tests/shared/condition-test-kit.ts";
import { named } from "#tests/shared/stable/named.ts";
import { savedPassage } from "#tests/shared/test-database/data-test-kit.ts";
import { readEssayOutline } from "#tests/shared/test-database/page-reads-test-kit.ts";
import { ESSAY_COPY } from "@/copy/features/essays/essay.ts";
import { SITE_COPY } from "@/copy/shared/site.ts";
import { changeOutline } from "@/server/features/essays/essay-writes.ts";
import { saveParagraph } from "@/server/features/essays/paragraph-writes.ts";
import { essayPath } from "@/util/features/essays/essay-path.ts";

const TITLE = "Rivers Remembered";

test.describe("essays", () => {
  test("paragraphs can be inserted, split, joined and deleted, and leaving with unsaved words asks first", async ({
    account,
    page,
    testData,
  }) => {
    const grimoire = await testData.grimoire("Delta history");
    const essay = await savedPassage(account.id, grimoire.id, {
      type: "essay",
      name: TITLE,
    });
    const address = { grimoireId: grimoire.id, essayId: essay.id };
    const writtenSummary = "11 words · 2 paragraphs";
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
      page.getByRole(
        ...named("button", ESSAY_COPY.actions("The levees held.")),
      ),
    );
    await click(page.getByRole(...named("menuitem", ESSAY_COPY.insertAfter)));

    const field = page.getByRole(...named("textbox", ESSAY_COPY.paragraphText));
    const save = page.getByRole(...named("button", ESSAY_COPY.save));
    const previous = page.getByRole(...named("button", ESSAY_COPY.previous));
    const next = page.getByRole(...named("button", ESSAY_COPY.next));
    const outline = page
      .getByRole(...named("navigation", SITE_COPY.breadcrumbs))
      .getByRole(...named("link", TITLE));
    const join = page.getByRole(...named("button", ESSAY_COPY.join));
    await expect(
      page.getByRole(...named("heading", "Downstream")),
    ).toBeVisible();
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
    await expect(field).toHaveText(
      "Flood marks remained. The river turned west.",
    );
    await expect(join).toHaveCount(1);
    await click(previous);
    await expect(field).toHaveText("The levees held.");
    await expect(join).toHaveCount(0);
    await expect(previous).toBeDisabled();
    await fillEditable(field, "The levees held overnight.");
    await click(outline);
    const leave = page.getByRole(...named("dialog", ESSAY_COPY.unsaved));
    await expect(leave).toBeVisible();
    await click(leave.getByRole(...named("button", ESSAY_COPY.keepWriting)));
    await expect(field).toHaveText("The levees held overnight.");
    await click(outline);
    await click(leave.getByRole(...named("button", ESSAY_COPY.saveAndLeave)));
    await expect(page.getByText(writtenSummary)).toBeVisible();
    await click(page.getByRole(...named("link", ESSAY_COPY.write)));
    await expect(field).toHaveText("The levees held overnight.");

    await fillEditable(field, "A draft I will discard.");
    await revisit(page, "back");
    await expect(leave).toBeVisible();
    await click(leave.getByRole(...named("button", ESSAY_COPY.discard)));
    await expect(page.getByText(writtenSummary)).toBeVisible();

    await click(page.getByRole(...named("link", "The levees held overnight.")));
    await fillEditable(field, "");
    await click(save);
    await expect(page.getByText("7 words · 1 paragraph")).toBeVisible();
    await click(page.getByRole(...named("link", ESSAY_COPY.write)));
    await expect(field).toHaveText(
      "Flood marks remained. The river turned west.",
    );
  });
});
