import { expect, test } from "vitest";
import { page } from "vitest/browser";
import { render } from "#tests/runners/vitest/browser/shared/render-with-text-test-kit.tsx";
import { sampleGrimoireId } from "#tests/runners/vitest/shared/id-test-kit.ts";
import { t } from "#tests/shared/site-text.ts";
import { named } from "#tests/shared/stable/named.ts";
import { GrimoiresBrowse } from "@/components/features/grimoires/grimoires-browse.tsx";
import type { GrimoireListEntry } from "@/domain/features/grimoires/grimoire-list.ts";

const CREATED_AT = new Date("2026-06-01T12:00:00Z");
const DELETED: GrimoireListEntry = {
  grimoire: {
    id: sampleGrimoireId(),
    name: "Old Drafts",
    createdAt: CREATED_AT,
    status: "deleted",
    sharing: { kind: "private" },
  },
  lastActive: CREATED_AT,
  openTasks: 0,
  passageCount: 1,
  activity: "7 months ago",
  resting: true,
};

test("a deleted grimoire is listed once the user asks for the deleted ones", async () => {
  await render(
    <GrimoiresBrowse entries={[DELETED]} savedPins={[]} folios={[]} />,
  );
  const link = page.getByRole(...named("link", DELETED.grimoire.name));

  await expect
    .element(page.getByRole(...named("heading", t("grimoiresPage.all"))))
    .toBeVisible();
  await expect.element(link).not.toBeInTheDocument();

  await page
    .getByRole(...named("button", t("grimoiresPage.showDeleted")))
    .click();

  await expect.element(link).toBeVisible();
});

test("a grimoire just pinned doesn't say that it shows no passages before they load", async () => {
  const { id } = DELETED.grimoire;
  await render(
    <GrimoiresBrowse
      entries={[DELETED]}
      savedPins={[{ id, row: null, shownPassageIds: null }]}
      folios={[]}
    />,
  );

  await expect
    .element(page.getByRole(...named("heading", DELETED.grimoire.name)))
    .toBeVisible();
  await expect
    .element(
      page.getByText(
        t("grimoiresPage.noneShown", { menu: t("grimoiresPage.shows") }),
      ),
    )
    .not.toBeInTheDocument();
});
