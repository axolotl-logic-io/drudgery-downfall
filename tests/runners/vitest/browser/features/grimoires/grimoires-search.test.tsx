import { expect, test, vi } from "vitest";
import { page } from "vitest/browser";
import { render } from "vitest-browser-react";
import {
  sampleGrimoireId,
  samplePassageId,
  sampleTaskId,
} from "#tests/runners/vitest/shared/id-test-kit.ts";
import { replace } from "#tests/runners/vitest/shared/router-test-kit.ts";
import { named } from "#tests/shared/stable/named.ts";
import { Grimoires } from "@/components/features/grimoires/grimoires.tsx";
import { GRIMOIRES_PAGE_COPY } from "@/copy/features/grimoires/grimoires-page.ts";
import type { PassageMatch } from "@/domain/features/grimoires/grimoire-search.ts";
import type { ListPassageKind } from "@/domain/features/passages/passage.ts";

vi.mock(import("next/navigation"), async (importOriginal) => ({
  ...(await importOriginal()),
  ...(await import("#tests/runners/vitest/shared/router-test-kit.ts")),
}));

const BROWSING = {
  browsing: { entries: [], pins: [], folios: [] },
  found: undefined,
};
const NOTHING_FOUND = {
  browsing: undefined,
  found: { grimoires: [], passages: [] },
};

// A passage with a task or tally for each text, all of which match.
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

function field(): ReturnType<typeof page.getByRole> {
  return page.getByRole(...named("searchbox", GRIMOIRES_PAGE_COPY.search));
}

// Types text and waits for the address its search asks for.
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
        .filter({ hasText: GRIMOIRES_PAGE_COPY.noMatches }),
    )
    .toBeVisible();

  await rerender(<Grimoires {...BROWSING} query="" />);

  await expect.element(field()).toHaveValue("");
  await expect
    .element(page.getByRole(...named("heading", GRIMOIRES_PAGE_COPY.all)))
    .toBeVisible();
});

test.for([
  {
    found: "a task and two tallies",
    passages: [
      matchOf("task", ["Draw a fox"]),
      matchOf("tally", ["Foxes seen", "Fox pages"]),
    ],
    count: "2 passages · 1 task · 2 tallies",
  },
  {
    found: "a tally",
    passages: [matchOf("tally", ["Foxes seen"])],
    count: "1 passage · 1 tally",
  },
  {
    found: "a task",
    passages: [matchOf("task", ["Draw a fox"])],
    count: "1 passage · 1 task",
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
    .element(page.getByRole(...named("heading", GRIMOIRES_PAGE_COPY.all)))
    .toBeVisible();
});

test("clearing a search opened from a link waits for the grimoires", async () => {
  const { rerender } = await render(
    <Grimoires {...NOTHING_FOUND} query="fox" />,
  );

  await field().fill("");

  await expect
    .element(page.getByText(GRIMOIRES_PAGE_COPY.loading))
    .toBeVisible();

  await rerender(<Grimoires {...BROWSING} query="" />);

  await expect
    .element(page.getByRole(...named("heading", GRIMOIRES_PAGE_COPY.all)))
    .toBeVisible();
});

test("without grimoires, a notice takes the place of the table", async () => {
  await render(<Grimoires {...BROWSING} query="" />);

  await expect.element(page.getByText(GRIMOIRES_PAGE_COPY.none)).toBeVisible();
  await expect.element(page.getByRole("table")).not.toBeInTheDocument();
});
