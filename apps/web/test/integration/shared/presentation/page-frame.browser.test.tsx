import type { JSX } from "react";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { page } from "vitest/browser";
import { render } from "vitest-browser-react";
import { PROBLEMS_COPY } from "@/shared/presentation/copy/problems.ts";
import { THEMES } from "@/shared/presentation/themes/themes.ts";
import { pageErrorFixture } from "../../../../stories/features/site/page-error.fixture.tsx";
import { inPageFrame } from "../../../../stories/fixtures/app/page-frame.fixture.tsx";
import {
  COPY,
  pageFrameFixture,
  pageFrameWithNavigationFixture,
} from "../../../../stories/fixtures/shared/presentation/page-frame.fixture.tsx";
import {
  boxOfNow,
  LAPTOP_VIEWPORT,
  NARROWEST_VIEWPORT,
  PHONE_VIEWPORT,
  settled,
  setViewport,
} from "../../../support/stable/browser.ts";
import { named } from "../../../support/stable/named.ts";
import { applyTheme } from "../../themes/theme-test-kit.ts";

const PHONE_GUTTER = 16;
const MAX_FRAME_WIDTH = 1024;
const WIDE_GUTTER = 24;

function shell(content: JSX.Element): JSX.Element {
  return pageFrameWithNavigationFixture({ content });
}

describe("page frame", () => {
  afterEach(async () => {
    await setViewport(LAPTOP_VIEWPORT);
  });

  test("centers the page and keeps the wide gutters when navigation is absent", {
    tags: ["visual-pointer"],
  }, async () => {
    await setViewport(LAPTOP_VIEWPORT);
    const content = pageFrameFixture();
    const screen = await render(shell(content));
    const heading = page.getByRole("heading", { level: 1 });
    const left = (LAPTOP_VIEWPORT.width - MAX_FRAME_WIDTH) / 2 + WIDE_GUTTER;

    expect(boxOfNow(heading)).toMatchObject({
      left,
      right: LAPTOP_VIEWPORT.width - left,
    });

    await screen.rerender(inPageFrame(content));

    expect(boxOfNow(heading)).toMatchObject({
      left,
      right: LAPTOP_VIEWPORT.width - left,
    });
  });

  describe.each(THEMES)("page frames in %s", (theme) => {
    beforeEach(() => {
      applyTheme(theme);
    });

    test.each([NARROWEST_VIEWPORT, PHONE_VIEWPORT])(
      "fits the page error frame at $width px",
      { tags: ["visual-pointer"] },
      async (viewport) => {
        await setViewport(viewport);
        const screen = await render(shell(pageFrameFixture()));
        const navigation = page.getByRole(...named("link", COPY.navigation));
        const heading = boxOfNow(page.getByRole("heading", { level: 1 }));

        expect(heading.left).toBe(PHONE_GUTTER);
        expect(heading.right).toBe(viewport.width - PHONE_GUTTER);

        navigation.element().focus();
        await screen.rerender(
          shell(
            pageErrorFixture({
              error: new Error("Private server detail"),
              retry: vi.fn<() => void>(),
            }),
          ),
        );

        expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(
          viewport.width,
        );
        expect(navigation.element()).toHaveFocus();

        await settled();
        const retry = boxOfNow(
          page.getByRole(...named("button", PROBLEMS_COPY.retry)),
        );

        expect(retry.left).toBeGreaterThanOrEqual(0);
        expect(retry.right).toBeLessThanOrEqual(viewport.width);
      },
    );
  });
});
