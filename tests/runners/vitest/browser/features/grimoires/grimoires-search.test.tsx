import { expect, test, vi } from "vitest";
import { page } from "vitest/browser";
import { render } from "vitest-browser-react";
import { replace } from "#tests/runners/vitest/shared/router-test-kit.ts";
import { named } from "#tests/shared/stable/named.ts";
import { Grimoires } from "@/components/features/grimoires/grimoires.tsx";
import { GRIMOIRES_PAGE_COPY } from "@/copy/features/grimoires/grimoires-page.ts";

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
