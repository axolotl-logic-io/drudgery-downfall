import { expect, test, vi } from "vitest";
import { page } from "vitest/browser";
import { render } from "vitest-browser-react";
import { Grimoires } from "@/components/features/grimoires/grimoires.tsx";
import { GRIMOIRES_PAGE_COPY } from "@/copy/grimoires-page.ts";
import { named } from "../../support/stable/named.ts";
import { replace } from "./router-test-kit.ts";

vi.mock(import("next/navigation"), async (importOriginal) => ({
  ...(await importOriginal()),
  ...(await import("./router-test-kit.ts")),
}));

const EMPTY = { entries: [], pins: [], folios: [], matches: [] };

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
  const { rerender } = await render(<Grimoires {...EMPTY} query="" />);

  await expect(searchFor("fox")).resolves.toBe("/grimoires?q=fox");

  await rerender(<Grimoires {...EMPTY} query="fox" />);

  await expect
    .element(page.getByText(GRIMOIRES_PAGE_COPY.noMatches))
    .toBeVisible();

  await rerender(<Grimoires {...EMPTY} query="" />);

  await expect.element(field()).toHaveValue("");
  await expect
    .element(page.getByRole(...named("heading", GRIMOIRES_PAGE_COPY.all)))
    .toBeVisible();
});

test("text typed while a search loads stays when its results arrive", async () => {
  const { rerender } = await render(<Grimoires {...EMPTY} query="" />);

  await expect(searchFor("fox")).resolves.toBe("/grimoires?q=fox");

  await field().fill("foxes");
  await rerender(<Grimoires {...EMPTY} query="fox" />);

  await expect.element(field()).toHaveValue("foxes");
});
