import { expect, test } from "vitest";
import { type Locator, page } from "vitest/browser";
import { render } from "#tests/runners/vitest/browser/shared/render-with-text-test-kit.tsx";
import {
  sampleGoalId,
  samplePassageId,
  sampleTaskId,
} from "#tests/runners/vitest/shared/id-test-kit.ts";
import { replace } from "#tests/runners/vitest/shared/router-test-kit.ts";
import { sampleTask } from "#tests/shared/passage-test-kit.ts";
import { t } from "#tests/shared/site-text.ts";
import { named } from "#tests/shared/stable/named.ts";
import type { PassageMatch } from "@/domain/features/goals/goal-search.ts";
import type { ListPassageKind } from "@/domain/features/passages/passage.ts";
import { Goals } from "@/web/features/goals/goals.tsx";

const BROWSING = {
  browsing: { entries: [], pins: [], folios: [] },
  found: undefined,
};
const NOTHING_FOUND = {
  browsing: undefined,
  found: { goals: [], passages: [] },
};

function matchOf(type: ListPassageKind, texts: readonly string[]): PassageMatch {
  const contents = texts.map((text) => sampleTask({ id: sampleTaskId(), text }));
  return {
    goal: {
      id: sampleGoalId(),
      name: "Forest",
      status: "active",
      sharing: { kind: "private" },
    },
    passage: { id: samplePassageId(), name: null, type },
    matches: contents.map(({ id }) => id),
    contents,
    tallies: undefined,
    moveGoals: [],
  };
}

function field(): Locator {
  return page.getByRole(...named("searchbox", t("goalsPage.search")));
}

async function searchFor(text: string): Promise<string> {
  const requested = Promise.withResolvers<string>();
  replace.mockImplementationOnce((href) => {
    requested.resolve(href);
  });
  await field().fill(text);
  return await requested.promise;
}

test("a link to Goals clears the search", async () => {
  const { rerender } = await render(<Goals {...BROWSING} query="" />);

  await expect(searchFor("fox")).resolves.toBe("/goals?q=fox");

  await rerender(<Goals {...NOTHING_FOUND} query="fox" />);

  await expect
    .element(page.getByRole("status").filter({ hasText: t("goalsPage.noMatches") }))
    .toBeVisible();

  await rerender(<Goals {...BROWSING} query="" />);

  await expect.element(field()).toHaveValue("");
  await expect.element(page.getByRole(...named("heading", t("goalsPage.all")))).toBeVisible();
});

test.for([
  {
    found: "a task and two tallies",
    passages: [matchOf("task", ["Draw a fox"]), matchOf("tally", ["Foxes seen", "Fox pages"])],
    count: `${t("taskWords.taskCount", { count: 1 })}${t("goalsPage.separator")}${t("tallyWords.taskCount", { count: 2 })}`,
  },
  {
    found: "a tally",
    passages: [matchOf("tally", ["Foxes seen"])],
    count: t("tallyWords.taskCount", { count: 1 }),
  },
  {
    found: "a task",
    passages: [matchOf("task", ["Draw a fox"])],
    count: t("taskWords.taskCount", { count: 1 }),
  },
])("a search that finds $found counts each by its own name", async ({ passages, count }) => {
  await render(<Goals browsing={undefined} found={{ goals: [], passages }} query="fox" />);

  await expect.element(page.getByText(count)).toBeVisible();
});

test("text typed while a search loads stays when its results arrive", async () => {
  const { rerender } = await render(<Goals {...BROWSING} query="" />);

  await expect(searchFor("fox")).resolves.toBe("/goals?q=fox");

  await field().fill("foxes");
  await rerender(<Goals {...NOTHING_FOUND} query="fox" />);

  await expect.element(field()).toHaveValue("foxes");
});

test("clearing the search shows the goals again before they load", async () => {
  const { rerender } = await render(<Goals {...BROWSING} query="" />);
  await searchFor("fox");
  await rerender(<Goals {...NOTHING_FOUND} query="fox" />);

  await field().fill("");

  await expect.element(page.getByRole(...named("heading", t("goalsPage.all")))).toBeVisible();
});

test("clearing a search opened from a link waits for the goals", async () => {
  const { rerender } = await render(<Goals {...NOTHING_FOUND} query="fox" />);

  await field().fill("");

  await expect.element(page.getByText(t("goalsPage.loading"))).toBeVisible();

  await rerender(<Goals {...BROWSING} query="" />);

  await expect.element(page.getByRole(...named("heading", t("goalsPage.all")))).toBeVisible();
});

test("without goals, a notice takes the place of the table", async () => {
  await render(<Goals {...BROWSING} query="" />);

  await expect
    .element(page.getByText(t("goalsPage.none", { button: t("newGoal.open") })))
    .toBeVisible();
  await expect.element(page.getByRole("table")).not.toBeInTheDocument();
});
