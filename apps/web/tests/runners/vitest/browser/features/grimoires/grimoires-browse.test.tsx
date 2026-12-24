import { expect, test, vi } from "vitest";
import { page } from "vitest/browser";
import { render } from "vitest-browser-react";
import { GrimoiresBrowse } from "@/components/features/grimoires/grimoires-browse.tsx";
import { GRIMOIRES_PAGE_COPY } from "@/copy/features/grimoires/grimoires-page.ts";
import type { GrimoireListEntry } from "@/domain/features/grimoires/grimoire-list.ts";
import { named } from "../../../../../shared/stable/named.ts";
import { sampleGrimoireId } from "../../../shared/id-test-kit.ts";

vi.mock(import("next/navigation"), async (importOriginal) => ({
  ...(await importOriginal()),
  ...(await import("../../../shared/router-test-kit.ts")),
}));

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
    .element(page.getByRole(...named("heading", GRIMOIRES_PAGE_COPY.all)))
    .toBeVisible();
  await expect.element(link).not.toBeInTheDocument();

  await page
    .getByRole(...named("button", GRIMOIRES_PAGE_COPY.showDeleted))
    .click();

  await expect.element(link).toBeVisible();
});
