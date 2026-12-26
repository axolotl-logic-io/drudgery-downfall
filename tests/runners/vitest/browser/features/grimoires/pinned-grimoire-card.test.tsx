import { describe, expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import { renderInSite } from "#tests/runners/vitest/browser/shared/render-in-site-test-kit.tsx";
import {
  sampleGrimoireId,
  samplePassageId,
  sampleTaskId,
} from "#tests/runners/vitest/shared/id-test-kit.ts";
import { samplePassage, sampleTask } from "#tests/shared/passage-test-kit.ts";
import { t } from "#tests/shared/site-text.ts";
import { named } from "#tests/shared/stable/named.ts";
import { GrimoiresBrowse } from "@/client/features/grimoires/grimoires-browse.tsx";
import type { PassageSummary } from "@/client/features/passages/passage-summary.ts";
import type { GrimoireListEntry } from "@/domain/features/grimoires/grimoire-list.ts";
import type { GrimoireId } from "@/domain/shared/ids.ts";
import { grimoirePath } from "@/shared/features/grimoires/grimoire-path.ts";

const CREATED_AT = new Date("2026-06-01T12:00:00Z");

function entryOf(id: GrimoireId, name: string): GrimoireListEntry {
  return {
    grimoire: {
      id,
      name,
      createdAt: CREATED_AT,
      status: "active",
      sharing: { kind: "private" },
    },
    lastActive: CREATED_AT,
    openTasks: 2,
    passageCount: 2,
    activity: "3 days ago",
    resting: false,
  };
}

const LIFE = entryOf(sampleGrimoireId(), "Life");
const GARDEN = entryOf(sampleGrimoireId(), "Garden");

function listPassage(name: string): PassageSummary {
  const passage = samplePassage({ id: samplePassageId(), name });
  return {
    passage,
    content: {
      kind: "list",
      contents: [sampleTask({ id: sampleTaskId(), text: `${name} first` })],
    },
    href: grimoirePath(LIFE.grimoire.id, passage.id),
  };
}

const PASSAGES = [listPassage("Tasks"), listPassage("Errands")];

async function renderPins(): Promise<void> {
  await renderInSite(
    <GrimoiresBrowse
      entries={[LIFE, GARDEN]}
      savedPins={[LIFE, GARDEN].map(({ grimoire: { id } }) => ({
        id,
        row: null,
        shownPassageIds: null,
      }))}
      folios={[
        {
          id: LIFE.grimoire.id,
          passages: PASSAGES,
          defaultPassages: PASSAGES.map(({ passage }) => passage.id),
          tallies: undefined,
        },
      ]}
    />,
  );
}

describe("a pinned grimoire's card", () => {
  test.for(PASSAGES)(
    "puts an add button at the foot of $passage.name",
    async ({ passage: { name } }) => {
      await renderPins();
      const section = page.getByRole(
        ...named(
          "region",
          t("grimoiresPage.passageIn", {
            passage: name,
            grimoire: LIFE.grimoire.name,
          }),
        ),
      );

      await expect
        .element(
          section.getByRole(
            ...named("button", t("grimoiresPage.addTo", { name })),
          ),
        )
        .toBeVisible();
    },
  );

  test("lists only the grimoire's passages in the Shows menu", async () => {
    await renderPins();
    await page
      .getByRole(
        ...named(
          "button",
          t("grimoiresPage.showing", {
            names: PASSAGES.map(({ passage }) => passage.name).join(", "),
          }),
        ),
      )
      .click();

    await expect
      .element(page.getByRole(...named("menuitemcheckbox", "Tasks")))
      .toBeChecked();
    expect(
      page
        .getByRole("menuitemcheckbox")
        .elements()
        .map((item) => item.textContent),
    ).toStrictEqual(PASSAGES.map(({ passage }) => passage.name));
  });

  test("opens the placement picker when the pointer moves a little during the click", async () => {
    await renderPins();
    const handle = page.getByRole(
      ...named("button", t("reorder.reorder", { text: LIFE.grimoire.name })),
    );

    await userEvent.dragAndDrop(handle, handle, {
      sourcePosition: { x: 8, y: 8 },
      targetPosition: { x: 16, y: 12 },
    });

    await expect
      .element(page.getByRole(...named("combobox", t("reorder.relativeTo"))))
      .toBeVisible();
  });
});
