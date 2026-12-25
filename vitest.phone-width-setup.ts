import { afterEach } from "vitest";
import { setViewport } from "#tests/runners/vitest/browser/shared/stable/browser.ts";
import {
  NARROWEST_VIEWPORT,
  sidewaysScrolls,
} from "#tests/shared/sideways-scroll-test-kit.ts";

afterEach(async ({ task }) => {
  if (task.result?.state === "fail") {
    return;
  }
  const { innerWidth: width, innerHeight: height } = globalThis;
  await setViewport(NARROWEST_VIEWPORT);
  const scrolls = sidewaysScrolls();
  await setViewport({ width, height });
  if (scrolls.length > 0) {
    throw new Error(
      `The page scrolls sideways on a phone ${NARROWEST_VIEWPORT.width} px wide:\n${scrolls.join("\n")}`,
    );
  }
});
