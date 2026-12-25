import { describe, expect, test, vi } from "vitest";
import { page } from "vitest/browser";
import { render } from "vitest-browser-react";
import {
  sampleGrimoireId,
  sampleNodeId,
  samplePassageId,
  sampleUserId,
} from "#tests/runners/vitest/shared/id-test-kit.ts";
import { named } from "#tests/shared/stable/named.ts";
import { EssayPage } from "@/components/features/essays/essay-page.tsx";
import type { OutlineNode } from "@/domain/features/essays/outline.ts";

vi.mock(
  import("next/navigation"),
  () => import("#tests/runners/vitest/shared/router-test-kit.ts"),
);

const SECTION: OutlineNode = {
  id: sampleNodeId(),
  kind: "section",
  parentId: null,
  name: "Floods",
};

describe("essay folds", () => {
  test("a section folds and opens when the browser refuses to store it", async () => {
    const write = vi
      .spyOn(Storage.prototype, "setItem")
      .mockImplementation(() => {
        throw new DOMException("Full", "QuotaExceededError");
      });
    await render(
      <EssayPage
        address={{
          grimoireId: sampleGrimoireId(),
          essayId: samplePassageId(),
        }}
        viewer={sampleUserId()}
        outline={{
          nodes: [SECTION],
          previews: {},
          lastEdited: undefined,
          wordGoal: null,
        }}
      />,
    );
    const section = page.getByRole(...named("button", SECTION.name));
    try {
      await section.click();

      await expect.element(section).toHaveAttribute("aria-expanded", "false");
      expect(write).toHaveBeenCalledWith(
        expect.any(String),
        JSON.stringify([SECTION.id]),
      );

      await section.click();

      await expect.element(section).toHaveAttribute("aria-expanded", "true");
    } finally {
      write.mockRestore();
    }
  });
});
