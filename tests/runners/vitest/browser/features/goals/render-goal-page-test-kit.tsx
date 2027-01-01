import type { JSX } from "react";
import { mockGoalOverview } from "#tests/runners/vitest/browser/shared/goal-overview-test-kit.ts";
import { FOX_GOAL } from "#tests/runners/vitest/browser/shared/goal-samples.ts";
import { inPageFrame } from "#tests/runners/vitest/browser/shared/page-frame-test-kit.tsx";
import { renderInSite } from "#tests/runners/vitest/browser/shared/render-in-site-test-kit.tsx";
import { inSiteFrame } from "#tests/runners/vitest/browser/shared/site-frame-test-kit.tsx";
import {
  LAPTOP_VIEWPORT,
  setViewport,
} from "#tests/runners/vitest/browser/shared/stable/browser.ts";
import { SIGNED_IN_USER, signInAs } from "#tests/runners/vitest/shared/current-user-test-kit.ts";
import { PASSAGE_ID, type Passage } from "@/domain/features/passages/passage.ts";
import { goalRoute } from "@/web/features/goals/goal-route.tsx";

const PASSAGE: Passage = {
  id: PASSAGE_ID.parse("a0c7c952-9f82-4640-9584-45e01b0c2513"),
  name: "Bench",
  type: "task",
};

async function setUpGoalPage(): Promise<void> {
  await setViewport(LAPTOP_VIEWPORT);
  signInAs(SIGNED_IN_USER);
  mockGoalOverview({
    passages: [{ passage: PASSAGE, contents: [] }],
    pinned: [PASSAGE],
  });
}

async function openGoalPage(section?: string, header?: JSX.Element): Promise<void> {
  const content = await goalRoute({
    goalId: FOX_GOAL.id,
    ...(section !== undefined && { part: section }),
    query: {},
  });
  await renderInSite(
    header === undefined ? inPageFrame(content) : await inSiteFrame(content, header),
  );
}

export { openGoalPage, PASSAGE, setUpGoalPage };
