import { expect } from "@playwright/test";
import { saveParagraph } from "@/server/writes/essays/essay-store.ts";
import { savePassage } from "@/server/writes/passages/passage-store.ts";
import { ESSAY_COPY } from "@/shared/presentation/copy/essay.ts";
import { GRIMOIRE_OVERVIEW_COPY } from "@/shared/presentation/copy/grimoire-overview.ts";
import { PASSAGES_COPY } from "@/shared/presentation/copy/passages.ts";
import { essayPath } from "@/shared/presentation/essays/essay-path.ts";
import { test } from "../support/playwright/fixtures.ts";
import { logIn } from "../support/playwright/log-in.ts";
import { named } from "../support/stable/named.ts";
import { click, fill, open, revisit } from "../support/stable/playwright.ts";
import { requireTestCondition } from "../support/test-condition.ts";

const PARAGRAPH_GOAL = 14;
const FIRST_PARAGRAPH_WORDS = 5;

test.describe("essay goals", () => {
  test("use_case_set_essay_goal", async ({ account, page, testData }) => {
    const quest = await testData.quest("Transportation Studies");
    const title = "The Case for a Night Train";
    const essay = await savePassage(account.id, quest.id, {
      type: "essay",
      name: title,
    });
    requireTestCondition(
      typeof essay === "object" && "id" in essay,
      "Essay not created",
    );
    const address = { questId: quest.id, essayId: essay.id };
    await expect(
      saveParagraph(account.id, address, {
        text: "Night trains run after dinner.",
      }),
    ).resolves.toMatchObject({ kind: "saved" });

    await logIn(page, account);
    await open(page, essayPath(address));
    await expect(page.getByRole(...named("heading", title))).toHaveCount(1);
    const gear = page.getByRole(...named("button", PASSAGES_COPY.settings));
    const dialog = page.getByRole(...named("dialog", PASSAGES_COPY.settings));
    const goal = dialog.getByRole(...named("spinbutton", ESSAY_COPY.wordGoal));
    const wordProgress = page.getByRole(
      ...named("progressbar", ESSAY_COPY.wordGoal),
    );
    const paragraphProgress = page.getByRole(
      ...named("progressbar", ESSAY_COPY.paragraphGoal),
    );
    await click(gear);
    await fill(goal, "2000");
    await expect(
      dialog.getByText(ESSAY_COPY.paragraphGoalPreview(PARAGRAPH_GOAL)),
    ).toBeVisible();
    await click(dialog.getByRole(...named("button", PASSAGES_COPY.save)));
    await expect(gear).toBeFocused();
    await expect(wordProgress).toHaveAttribute(
      "aria-valuetext",
      "5 of 2,000 words",
    );
    await expect(paragraphProgress).toHaveAttribute(
      "aria-valuetext",
      "1 of 14 paragraphs",
    );

    await revisit(page, "reload");
    await expect(paragraphProgress).toHaveAttribute(
      "aria-valuetext",
      "1 of 14 paragraphs",
    );
    const panelLabels = GRIMOIRE_OVERVIEW_COPY.panel;
    await click(page.getByRole(...named("button", panelLabels.expand)));
    const panel = page.getByRole(...named("dialog", panelLabels.label));
    await expect(
      panel.getByRole(...named("progressbar", ESSAY_COPY.wordGoal)),
    ).toHaveAttribute("aria-valuetext", "5 of 2,000 words");
    await expect(
      panel.getByRole(...named("progressbar", ESSAY_COPY.paragraphGoal)),
    ).toHaveAttribute("aria-valuetext", "1 of 14 paragraphs");
    await click(panel.getByRole(...named("button", panelLabels.collapse)));
    await click(gear);
    await expect(goal).toHaveValue("2000");
    await fill(goal, "");
    await click(dialog.getByRole(...named("button", PASSAGES_COPY.save)));
    await expect(gear).toBeFocused();
    await expect(paragraphProgress).toHaveCount(0);
    await expect(
      page.getByText(ESSAY_COPY.summary(FIRST_PARAGRAPH_WORDS, 1)),
    ).toBeVisible();
  });
});
