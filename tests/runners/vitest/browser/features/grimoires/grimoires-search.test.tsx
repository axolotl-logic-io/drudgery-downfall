import { expect, test } from "vitest";
import { type Locator, page } from "vitest/browser";
import { render } from "#tests/runners/vitest/browser/shared/render-with-text-test-kit.tsx";
import {
  sampleGrimoireId,
  samplePassageId,
  sampleTaskId,
} from "#tests/runners/vitest/shared/id-test-kit.ts";
import { replace } from "#tests/runners/vitest/shared/router-test-kit.ts";
import { t } from "#tests/shared/site-text.ts";
import { named } from "#tests/shared/stable/named.ts";
import { Grimoires } from "@/client/features/grimoires/grimoires.tsx";
import type { PassageMatch } from "@/domain/features/grimoires/grimoire-search.ts";
import type { ListPassageKind } from "@/domain/features/passages/passage.ts";

const BROWSING = {
  browsing: { entries: [], pins: [], folios: [] },
  found: undefined,
};
const NOTHING_FOUND = {
  browsing: undefined,
  found: { grimoires: [], passages: [] },
};

function matchOf(
  type: ListPassageKind,
  texts: readonly string[],
): PassageMatch {
  const contents = texts.map((text) => ({
    id: sampleTaskId(),
    text,
    taskNumber: null,
    checkedOff: false,
    recurring: false,
    cadence: "daily" as const,
    createdAt: new Date("2026-11-10T08:00:00Z"),
  }));
  return {
    grimoire: {
      id: sampleGrimoireId(),
      name: "Forest",
      status: "active",
      sharing: { kind: "private" },
    },
    passage: { id: samplePassageId(), name: "Notes", type },
    matches: contents.map(({ id }) => id),
    contents,
    tallies: undefined,
    moveGrimoires: [],
  };
}

function field(): Locator {
  return page.getByRole(...named("searchbox", t("grimoiresPage.search")));
}

async function searchFor(text: string): Promise<string> {
  const requested = Promise.withResolvers<string>();
  replace.mockImplementationOnce((href) => {
    requested.resolve(href);
  });
  await field().fill(text);
  return await requested.promise;
}

test("a link to Grimoires clears the search", async () => {
  const { rerender } = await render(<Grimoires {...BROWSING} query="" />);

  await expect(searchFor("fox")).resolves.toBe("/grimoires?q=fox");

  await rerender(<Grimoires {...NOTHING_FOUND} query="fox" />);

  await expect
    .element(
      page
        .getByRole("status")
        .filter({ hasText: t("grimoiresPage.noMatches") }),
    )
    .toBeVisible();

  await rerender(<Grimoires {...BROWSING} query="" />);

  await expect.element(field()).toHaveValue("");
  await expect
    .element(page.getByRole(...named("heading", t("grimoiresPage.all"))))
    .toBeVisible();
});

test.for([
  {
    found: "a task and two tallies",
    passages: [
      matchOf("task", ["Draw a fox"]),
      matchOf("tally", ["Foxes seen", "Fox pages"]),
    ],
    count: `${t("grimoiresPage.passageCount", { count: 2 })}${t("grimoiresPage.separator")}${t("grimoiresPage.tasksAndTallies", { tasks: 1, tallies: 2 })}`,
  },
  {
    found: "a tally",
    passages: [matchOf("tally", ["Foxes seen"])],
    count: `${t("grimoiresPage.passageCount", { count: 1 })}${t("grimoiresPage.separator")}${t("tallyWords.taskCount", { count: 1 })}`,
  },
  {
    found: "a task",
    passages: [matchOf("task", ["Draw a fox"])],
    count: `${t("grimoiresPage.passageCount", { count: 1 })}${t("grimoiresPage.separator")}${t("taskWords.taskCount", { count: 1 })}`,
  },
])(
  "a search that finds $found counts each by its own name",
  async ({ passages, count }) => {
    await render(
      <Grimoires
        browsing={undefined}
        found={{ grimoires: [], passages }}
        query="fox"
      />,
    );

    await expect.element(page.getByText(count)).toBeVisible();
  },
);

test("text typed while a search loads stays when its results arrive", async () => {
  const { rerender } = await render(<Grimoires {...BROWSING} query="" />);

  await expect(searchFor("fox")).resolves.toBe("/grimoires?q=fox");

  await field().fill("foxes");
  await rerender(<Grimoires {...NOTHING_FOUND} query="fox" />);

  await expect.element(field()).toHaveValue("foxes");
});

test("clearing the search shows the grimoires again before they load", async () => {
  const { rerender } = await render(<Grimoires {...BROWSING} query="" />);
  await searchFor("fox");
  await rerender(<Grimoires {...NOTHING_FOUND} query="fox" />);

  await field().fill("");

  await expect
    .element(page.getByRole(...named("heading", t("grimoiresPage.all"))))
    .toBeVisible();
});

test("clearing a search opened from a link waits for the grimoires", async () => {
  const { rerender } = await render(
    <Grimoires {...NOTHING_FOUND} query="fox" />,
  );

  await field().fill("");

  await expect
    .element(page.getByText(t("grimoiresPage.loading")))
    .toBeVisible();

  await rerender(<Grimoires {...BROWSING} query="" />);

  await expect
    .element(page.getByRole(...named("heading", t("grimoiresPage.all"))))
    .toBeVisible();
});

test("without grimoires, a notice takes the place of the table", async () => {
  await render(<Grimoires {...BROWSING} query="" />);

  await expect
    .element(
      page.getByText(
        t("grimoiresPage.none", { button: t("newGrimoire.open") }),
      ),
    )
    .toBeVisible();
  await expect.element(page.getByRole("table")).not.toBeInTheDocument();
});
