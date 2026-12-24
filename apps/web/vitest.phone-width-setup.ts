// After each browser test and story, narrows the page to a phone's width and
// fails the test if what it left on the page scrolls sideways.
import { afterEach } from "vitest";
import {
  nextRenderingUpdate,
  setViewport,
} from "./tests/runners/vitest/browser/shared/stable/browser.ts";
import {
  NARROWEST_VIEWPORT,
  sidewaysScrolls,
} from "./tests/shared/sideways-scroll-test-kit.ts";

afterEach(async ({ task }) => {
  // A failed test's page says nothing more.
  if (task.result?.state === "fail") {
    return;
  }
  const { innerWidth: width, innerHeight: height } = globalThis;
  await setViewport(NARROWEST_VIEWPORT);
  // The first frame runs what listens for the new size, and the second comes
  // after the page shows it.
  await nextRenderingUpdate();
  await nextRenderingUpdate();
  const scrolls = sidewaysScrolls();
  await setViewport({ width, height });
  if (scrolls.length > 0) {
    throw new Error(
      `The page scrolls sideways on a phone ${NARROWEST_VIEWPORT.width} px wide:\n${scrolls.join("\n")}`,
    );
  }
});
