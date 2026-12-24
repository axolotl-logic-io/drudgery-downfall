// The page makes the Word file in the browser, so the user can change what to
// export while it is under way. These tests replace the file's generator.

import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { page } from "vitest/browser";
import { render } from "vitest-browser-react";
import { holdAction } from "#tests/runners/vitest/browser/shared/hold-action-test-kit.ts";
import { named } from "#tests/shared/stable/named.ts";
import { exportFilename } from "@/components/features/essays/export-formats.ts";
import { ExportPage } from "@/components/features/essays/export-page.tsx";
import type { exportWord as makeWord } from "@/components/features/essays/export-word.ts";
import { ESSAY_COPY } from "@/copy/features/essays/essay.ts";

const { exportWord } = vi.hoisted(() => ({
  exportWord: vi.fn<typeof makeWord>(),
}));
vi.mock(import("@/components/features/essays/export-word.ts"), () => ({
  exportWord,
}));

const FILENAME = exportFilename("River towns", "docx");
const download = page.getByRole(
  ...named("button", ESSAY_COPY.download(FILENAME)),
);

// The names of the files the page saved.
let saved: string[] = [];

async function openWord(): Promise<void> {
  await render(
    <ExportPage
      essay={{ title: "River towns", body: [], omitted: [], worksCited: [] }}
    />,
  );
  await page.getByRole(...named("tab", ESSAY_COPY.word)).click();
}

describe("an essay's Word download", () => {
  beforeEach(() => {
    saved = [];
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(
      function save(this: HTMLAnchorElement): void {
        saved.push(this.download);
      },
    );
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  test("the page saves the Word file once it is ready", async () => {
    const word = holdAction(exportWord);
    await openWord();
    await download.click();
    await word.called;

    await expect
      .element(page.getByRole(...named("button", ESSAY_COPY.preparingDownload)))
      .toBeDisabled();
    expect(saved).toStrictEqual([]);

    word.answer(new Blob(["paper"]));

    await expect.element(download).toBeEnabled();
    expect(saved).toStrictEqual([FILENAME]);
  });

  test("a change of format while the Word file is prepared saves nothing", async () => {
    const stale = holdAction(exportWord);
    await openWord();
    await download.click();
    await stale.called;
    await page.getByRole(...named("tab", ESSAY_COPY.markdown)).click();
    stale.answer(new Blob(["stale paper"]));
    // The next Word file is saved after the stale one would have been.
    const current = holdAction(exportWord);
    await page.getByRole(...named("tab", ESSAY_COPY.word)).click();
    await download.click();
    await current.called;

    expect(saved).toStrictEqual([]);

    current.answer(new Blob(["paper"]));

    await expect.element(download).toBeEnabled();
    expect(saved).toStrictEqual([FILENAME]);
  });
});
