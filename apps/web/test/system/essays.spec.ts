import { expect } from "@playwright/test";
import { readEssayOutline } from "@/server/reads/essays/essay-reads.ts";
import { changeOutline } from "@/server/writes/essays/essay-store.ts";
import { readExperience } from "@/server/writes/experience/experience-store.ts";
import { savePassage } from "@/server/writes/passages/passage-store.ts";
import { ESSAY_COPY } from "@/shared/presentation/copy/essay.ts";
import { GRIMOIRE_OVERVIEW_COPY } from "@/shared/presentation/copy/grimoire-overview.ts";
import { HOME_COPY } from "@/shared/presentation/copy/home.ts";
import { PASSAGES_COPY } from "@/shared/presentation/copy/passages.ts";
import { REORDER_COPY } from "@/shared/presentation/copy/reorder.ts";
import { SITE_COPY } from "@/shared/presentation/copy/site.ts";
import { essayPath } from "@/shared/presentation/essays/paragraph.ts";
import { addMember } from "../support/grimoires/grimoire-members-test-kit.ts";
import { newPassageKindName } from "../support/parts/new-list/names.ts";
import { test } from "../support/playwright/fixtures.ts";
import { logIn } from "../support/playwright/log-in.ts";
import { containing, named } from "../support/stable/named.ts";
import {
  check,
  click,
  drag,
  fill,
  fillEditable,
  open,
  revisit,
} from "../support/stable/playwright.ts";
import { requireTestCondition } from "../support/test-condition.ts";

const NEW_PASSAGE: typeof GRIMOIRE_OVERVIEW_COPY.newPassage =
  GRIMOIRE_OVERVIEW_COPY.newPassage;
const TITLE = "Rivers Remembered";

test.describe("essays", () => {
  test("use_case_create_essay", async ({
    account,
    otherAccount,
    page,
    testData,
  }) => {
    const quest = await testData.quest("Delta history");
    await addMember(account, quest.id, otherAccount);
    const before = await readExperience(otherAccount.id);
    await logIn(page, otherAccount);
    await open(page, `/grimoires/${quest.id}`);
    await click(
      page.getByRole(
        ...named("button", GRIMOIRE_OVERVIEW_COPY.allPassages.newPassage),
      ),
    );
    const kinds = page.getByRole(...named("dialog", NEW_PASSAGE.title));
    await check(
      kinds.getByRole(...named("radio", newPassageKindName("essay"))),
    );
    await click(kinds.getByRole(...named("button", NEW_PASSAGE.next)));
    const details = page.getByRole(
      ...named("dialog", NEW_PASSAGE.titleOf("essay")),
    );
    await fill(details.getByRole(...named("textbox", ESSAY_COPY.title)), TITLE);
    await click(details.getByRole(...named("button", NEW_PASSAGE.create)));
    await expect(
      page.getByRole(...named("heading", TITLE, { level: 1 })),
    ).toBeVisible();
    await expect(page.getByText(ESSAY_COPY.empty)).toBeVisible();
    const after = await readExperience(otherAccount.id);
    expect(after.experience).toBe(before.experience + 1);

    await click(page.getByRole(...named("button", ESSAY_COPY.section)));
    await fill(
      page.getByRole(...named("textbox", ESSAY_COPY.sectionName)),
      "Introduction",
    );
    await click(page.getByRole(...named("button", ESSAY_COPY.save)));
    await expect(
      page.getByRole(...named("button", "Introduction")),
    ).toBeVisible();
    const breadcrumbs = page.getByRole(
      ...named("navigation", SITE_COPY.breadcrumbs),
    );
    await click(breadcrumbs.getByRole(...named("link", quest.name)));
    // A new essay starts unpinned, in All lists; pinned, it shows in full.
    await click(
      page.getByRole(...named("button", GRIMOIRE_OVERVIEW_COPY.pin(TITLE))),
    );
    const card = page.getByRole(...named("region", TITLE));
    await expect(card).toContainText("0 words");
    await expect(card).toContainText("Introduction");
    await click(card.getByRole("link"));

    const settings = page.getByRole(...named("button", PASSAGES_COPY.settings));
    const dialog = page.getByRole(...named("dialog", PASSAGES_COPY.settings));
    await click(settings);
    await expect(dialog).toBeVisible();
    await expect(
      page.getByRole(...named("combobox", PASSAGES_COPY.fields.kind)),
    ).toHaveCount(0);
    await fill(
      page.getByRole(...named("textbox", ESSAY_COPY.title)),
      "Rivers Revisited",
    );
    await click(page.getByRole(...named("button", PASSAGES_COPY.save)));
    await expect(
      page.getByRole(...named("heading", "Rivers Revisited", { level: 1 })),
    ).toBeVisible();
    await expect(dialog).toHaveCount(0);
    await expect(settings).toBeFocused();
    await click(settings);
    await click(page.getByRole(...named("button", ESSAY_COPY.removeEssay)));
    const confirm = page.getByRole(
      ...named("alertdialog", ESSAY_COPY.removeEssay),
    );
    await click(confirm.getByRole(...named("button", ESSAY_COPY.removeEssay)));
    // The quest's only list is gone, so Overview offers New list alone.
    await expect(
      page.getByRole(
        ...named("button", GRIMOIRE_OVERVIEW_COPY.allPassages.newPassage),
      ),
    ).toBeVisible();
    await expect(
      page.getByRole(...named("region", "Rivers Revisited")),
    ).toHaveCount(0);
  });

  test.describe("use_case_outline_essay", () => {
    test("returning from Home clears a refused outline move", {
      tag: ["@navigation-context", "@webkit"],
    }, async ({ account, page, testData }) => {
      const quest = await testData.quest("Delta history");
      const essay = await savePassage(account.id, quest.id, {
        type: "essay",
        name: TITLE,
      });
      requireTestCondition(
        typeof essay === "object" && "id" in essay,
        "Essay not created",
      );
      const address = { questId: quest.id, essayId: essay.id };
      const parent = "Conclusion";
      const child = "Final thought";
      await changeOutline(account.id, address, {
        kind: "add",
        node: { kind: "section", name: parent },
      });
      await changeOutline(account.id, address, {
        kind: "add",
        node: { kind: "section", name: child },
      });
      const [parentSection, childSection] = (
        await readEssayOutline(account.id, quest.id, essay.id)
      ).nodes;
      requireTestCondition(
        parentSection !== undefined && childSection !== undefined,
        "Outline sections not created",
      );

      await logIn(page, account);
      await open(page, essayPath(address));
      // Another edit puts the destination inside the source after this
      // browser has loaded the outline.
      await expect(
        changeOutline(account.id, address, {
          kind: "move",
          id: childSection.id,
          to: { parentId: parentSection.id },
        }),
      ).resolves.toMatchObject({ kind: "saved" });
      await drag(
        page.getByRole(...named("button", REORDER_COPY.reorder(parent))),
        page.getByRole(...named("button", child)),
        {},
      );
      const refusal = page
        .getByRole("alert")
        .filter({ hasText: ESSAY_COPY.cycle });

      await expect(refusal).toBeVisible();

      const trail = page.getByRole(
        ...named("navigation", SITE_COPY.breadcrumbs),
      );
      await click(trail.getByRole(...named("link", HOME_COPY.heading)));

      await expect(
        page.getByRole(...named("heading", HOME_COPY.heading)),
      ).toBeVisible();

      await revisit(page, "back");

      await expect(
        page.getByRole(...named("heading", TITLE, { level: 1 })),
      ).toBeVisible();
      await expect(refusal).toHaveCount(0);
    });
  });

  test("use_case_write_paragraph", {
    tag: "@webkit",
  }, async ({ account, page, testData }) => {
    const quest = await testData.quest("Delta history");
    const essay = await savePassage(account.id, quest.id, {
      type: "essay",
      name: TITLE,
    });
    requireTestCondition(
      typeof essay === "object" && "id" in essay,
      "Essay not created",
    );
    const address = { questId: quest.id, essayId: essay.id };
    const writtenSummary = "15 words · 3 paragraphs";
    await changeOutline(account.id, address, {
      kind: "add",
      node: { kind: "section", name: "Downstream" },
    });
    const [section] = (await readEssayOutline(account.id, quest.id, essay.id))
      .nodes;
    requireTestCondition(section !== undefined, "Section not created");
    await changeOutline(account.id, address, {
      kind: "add",
      node: { kind: "paragraph", content: "The levees held." },
    });
    const downstream = (await readEssayOutline(account.id, quest.id, essay.id))
      .lastEdited;
    requireTestCondition(downstream !== undefined, "Paragraph not created");
    await changeOutline(account.id, address, {
      kind: "move",
      id: downstream,
      to: { parentId: section.id },
    });

    await changeOutline(account.id, address, {
      kind: "add",
      node: { kind: "section", name: "Upstream" },
    });
    const upstream = (
      await readEssayOutline(account.id, quest.id, essay.id)
    ).nodes.find((node) => node.kind === "section" && node.name === "Upstream");
    requireTestCondition(upstream !== undefined, "Section not created");
    await changeOutline(account.id, address, {
      kind: "move",
      id: upstream.id,
      to: { parentId: null, before: section.id },
    });
    await changeOutline(account.id, address, {
      kind: "add",
      node: { kind: "paragraph", content: "Upstream, the rain fell." },
    });
    const first = (await readEssayOutline(account.id, quest.id, essay.id))
      .lastEdited;
    requireTestCondition(first !== undefined, "Paragraph not created");
    await changeOutline(account.id, address, {
      kind: "move",
      id: first,
      to: { parentId: upstream.id },
    });

    await logIn(page, account);
    await open(page, essayPath(address));
    await click(page.getByRole(...named("link", "The levees held.")));
    await click(
      page.getByRole(...named("link", ESSAY_COPY.backToEssay(TITLE))),
    );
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
    const outline = page.getByRole(
      ...named("link", ESSAY_COPY.backToEssay(TITLE)),
    );
    const join = page.getByRole(...named("button", ESSAY_COPY.join));
    await expect(
      page.getByRole(...named("heading", "Downstream")),
    ).toBeVisible();
    await fillEditable(field, "Flood marks remained.\n\nThe river turned.");
    await click(save);
    await expect(field).toHaveText("Flood marks remained.");
    await expect(page.getByText("¶ 3 / 4")).toBeVisible();
    await click(next);
    await expect(field).toHaveText("The river turned.");
    await expect(next).toBeDisabled();

    await fillEditable(field, "The river turned west.");
    await click(join);
    await expect(field).toHaveText(
      "Flood marks remained. The river turned west.",
    );
    await expect(join).toHaveCount(1);
    await click(previous);
    await expect(field).toHaveText("The levees held.");
    await expect(join).toHaveCount(0);
    await click(previous);
    await expect(field).toHaveText("Upstream, the rain fell.");
    await expect(previous).toBeDisabled();
    await click(next);
    await expect(field).toHaveText("The levees held.");
    await fillEditable(field, "The old levees held.");
    await click(page.getByRole(...named("button", ESSAY_COPY.context)));
    const context = page.getByRole(...named("dialog", ESSAY_COPY.contextTitle));
    await click(
      context.getByRole(...named("button", ESSAY_COPY.contextModes.after)),
    );
    const neighbor = page.getByRole(
      ...named("button", containing("Flood marks remained")),
    );
    await click(neighbor);
    await expect(field).toHaveText(
      "Flood marks remained. The river turned west.",
    );
    await click(previous);
    await expect(field).toHaveText("The old levees held.");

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
    await expect(page.getByText("11 words · 2 paragraphs")).toBeVisible();
    await click(page.getByRole(...named("link", ESSAY_COPY.write)));
    await expect(field).toHaveText(
      "Flood marks remained. The river turned west.",
    );
    await click(outline);
    await click(page.getByRole(...named("link", ESSAY_COPY.paragraph)));
    await expect(
      page.getByRole(...named("heading", ESSAY_COPY.root)),
    ).toBeVisible();
    await expect(field).toBeEmpty();
  });
});
