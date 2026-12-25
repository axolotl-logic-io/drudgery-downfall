import { describe, expect, test, vi } from "vitest";
import { page } from "vitest/browser";
import { render } from "#tests/runners/vitest/browser/shared/render-with-text-test-kit.tsx";
import { formatTime } from "@/components/base/time-format.ts";
import { ParagraphConflictPanel } from "@/components/features/essays/paragraph-conflict.tsx";

const SAVED_AT = new Date("2026-10-13T00:16:00Z");
const ENGLISH = /^Oct 1[23], 2026, \d\d:16 [AP]M$/u;

describe("the time of a paragraph's conflict", () => {
  test("is in English and in the browser's zone, whichever language the browser uses", async () => {
    await render(
      <ParagraphConflictPanel
        conflict={{
          kind: "conflict",
          latest: undefined,
          version: 1,
          savedBy: "Rowan Hale",
          savedAt: SAVED_AT,
        }}
        busy={false}
        onOverwrite={vi.fn<() => void>()}
        onAcceptSaved={vi.fn<() => void>()}
      />,
    );
    const time = page.getByText(ENGLISH);

    await expect.element(time).toBeVisible();
    await expect
      .element(time)
      .toHaveTextContent(formatTime(SAVED_AT, "minute", undefined));
  });
});
