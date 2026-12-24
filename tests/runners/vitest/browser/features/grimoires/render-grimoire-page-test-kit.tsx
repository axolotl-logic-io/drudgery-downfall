// What the grimoire page's browser tests share: the signed-in user and reads
// each test starts from, and the page in its frame. Each test file mocks the
// user and the router itself, as Vitest hoists vi.mock only in the file that
// calls it.
import { render } from "vitest-browser-react";
import { mockGrimoireOverview } from "#tests/runners/vitest/browser/shared/grimoire-overview-test-kit.ts";
import { FOX_GRIMOIRE } from "#tests/runners/vitest/browser/shared/grimoire-samples.ts";
import { inPageFrame } from "#tests/runners/vitest/browser/shared/page-frame-test-kit.tsx";
import {
  LAPTOP_VIEWPORT,
  setViewport,
} from "#tests/runners/vitest/browser/shared/stable/browser.ts";
import {
  SIGNED_IN_USER,
  signInAs,
} from "#tests/runners/vitest/shared/current-user-test-kit.ts";
import GrimoirePage from "@/app/grimoires/[grimoireId]/page.tsx";
import {
  PASSAGE_ID,
  type Passage,
} from "@/domain/features/passages/passage.ts";

const PASSAGE: Passage = {
  id: PASSAGE_ID.parse("a0c7c952-9f82-4640-9584-45e01b0c2513"),
  position: 0,
  name: "Bench",
  type: "task",
  version: 0,
};

// Signs in on a laptop, with FOX_GRIMOIRE holding only PASSAGE, pinned.
async function setUpGrimoirePage(): Promise<void> {
  await setViewport(LAPTOP_VIEWPORT);
  signInAs(SIGNED_IN_USER);
  mockGrimoireOverview({
    passages: [{ passage: PASSAGE, contents: [] }],
    pinned: [PASSAGE],
  });
}

// Renders FOX_GRIMOIRE's page, on the section its address names.
async function openGrimoirePage(section?: string): Promise<void> {
  const content = await GrimoirePage({
    params: Promise.resolve({ grimoireId: FOX_GRIMOIRE.id }),
    searchParams: Promise.resolve({ section }),
  });
  await render(inPageFrame(content));
}

export { openGrimoirePage, PASSAGE, setUpGrimoirePage };
