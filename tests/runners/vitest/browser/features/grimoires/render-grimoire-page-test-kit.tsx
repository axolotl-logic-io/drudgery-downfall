import type { JSX } from "react";
import { mockGrimoireOverview } from "#tests/runners/vitest/browser/shared/grimoire-overview-test-kit.ts";
import { FOX_GRIMOIRE } from "#tests/runners/vitest/browser/shared/grimoire-samples.ts";
import { inPageFrame } from "#tests/runners/vitest/browser/shared/page-frame-test-kit.tsx";
import { renderInSite } from "#tests/runners/vitest/browser/shared/render-in-site-test-kit.tsx";
import { inSiteFrame } from "#tests/runners/vitest/browser/shared/site-frame-test-kit.tsx";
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
  name: "Bench",
  type: "task",
};

async function setUpGrimoirePage(): Promise<void> {
  await setViewport(LAPTOP_VIEWPORT);
  signInAs(SIGNED_IN_USER);
  mockGrimoireOverview({
    passages: [{ passage: PASSAGE, contents: [] }],
    pinned: [PASSAGE],
  });
}

async function openGrimoirePage(
  section?: string,
  header?: JSX.Element,
): Promise<void> {
  const content = await GrimoirePage({
    params: Promise.resolve({ grimoireId: FOX_GRIMOIRE.id }),
    searchParams: Promise.resolve({ section }),
  });
  await renderInSite(
    header === undefined
      ? inPageFrame(content)
      : await inSiteFrame(content, header),
  );
}

export { openGrimoirePage, PASSAGE, setUpGrimoirePage };
