import { describe, expect, test, vi } from "vitest";
import { page } from "vitest/browser";
import { render } from "vitest-browser-react";
import { EssayPage } from "@/components/features/essays/essay-page.tsx";
import type { OutlineNode } from "@/domain/features/essays/outline.ts";
import {
  grimoireIdFixture,
  nodeIdFixture,
  passageIdFixture,
  userIdFixture,
} from "../../../../support/id-fixtures.ts";
import { named } from "../../../../support/stable/named.ts";

vi.mock(
  import("next/navigation"),
  () => import("../../../../support/router-test-kit.ts"),
);

const SECTION: OutlineNode = {
  id: nodeIdFixture(),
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
          grimoireId: grimoireIdFixture(),
          essayId: passageIdFixture(),
        }}
        viewer={userIdFixture()}
        outline={{ nodes: [SECTION], lastEdited: undefined, wordGoal: null }}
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
