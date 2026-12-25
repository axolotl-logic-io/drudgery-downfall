import { describe, expect, test, vi } from "vitest";
import { page } from "vitest/browser";
import { render } from "#tests/runners/vitest/browser/shared/render-with-text-test-kit.tsx";
import { sampleGrimoireId } from "#tests/runners/vitest/shared/id-test-kit.ts";
import {
  reference,
  zoteroPassage,
} from "#tests/runners/vitest/shared/zotero/reference-test-kit.ts";
import { t } from "#tests/shared/site-text.ts";
import { named } from "#tests/shared/stable/named.ts";
import type { PinChanger } from "@/components/features/passages/passage-summary.ts";
import { PinnedZoteroReferences } from "@/components/features/zotero/pinned-zotero-references.tsx";
import { grimoirePath } from "@/util/features/grimoires/grimoire-path.ts";

describe("a Zotero List pinned to its grimoire's overview", () => {
  test("its button shows and hides the buried references", async () => {
    const { passage } = zoteroPassage();
    await render(
      <PinnedZoteroReferences
        passage={passage}
        references={[
          reference("Austen, Jane", "Emma"),
          reference("Carroll, Lewis", "Alice", { buried: true }),
        ]}
        href={grimoirePath(sampleGrimoireId(), passage.id)}
        onPin={vi.fn<PinChanger>(() => {
          throw new Error("The test doesn't expect a pin to change");
        })}
      />,
    );
    const toggle = page.getByRole(
      ...named("button", t("grimoireOverview.pinned.buried", { count: 1 })),
    );
    const buried = page.getByRole(...named("list", t("zotero.list.buried")));

    await expect.element(buried).not.toBeInTheDocument();

    await toggle.click();

    await expect.element(buried).toBeVisible();
    await expect.element(buried).toMatchTextContent("Alice");

    await toggle.click();

    await expect.element(buried).not.toBeInTheDocument();
  });
});
