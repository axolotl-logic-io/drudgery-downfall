import { describe, expect, test, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import { render } from "vitest-browser-react";
import { ExportPage } from "@/client/features/essays/export-page.tsx";
import type { EssayExport } from "@/shared/domain/essays/essay-export.ts";
import { NODE_ID } from "@/shared/domain/essays/outline.ts";
import { PASSAGE_ID } from "@/shared/domain/passages/passage.ts";
import { ESSAY_COPY } from "@/shared/presentation/copy/essay.ts";
import { grimoireIdFixture } from "../../support/id-fixtures.ts";
import { named } from "../../support/stable/named.ts";
import { requireTestCondition } from "../../support/test-condition.ts";

describe("essay export", () => {
  test("copying rich text puts the title, headings, paragraphs and italic works on the clipboard as formatted HTML", async () => {
    const write = vi.spyOn(navigator.clipboard, "write").mockResolvedValue();
    const essay: EssayExport = {
      title: "River towns",
      body: [
        {
          id: NODE_ID.parse(crypto.randomUUID()),
          kind: "section",
          depth: 1,
          text: "Floods",
        },
        {
          id: NODE_ID.parse(crypto.randomUUID()),
          kind: "paragraph",
          text: "The river rose each spring.",
        },
      ],
      omitted: [],
      worksCited: [
        {
          key: "delta-voices",
          entry: [
            { text: "Lee, Ana. ", italic: false },
            { text: "Delta Voices", italic: true },
            { text: ", 2004.", italic: false },
          ],
        },
      ],
    };
    await render(
      <ExportPage
        address={{
          questId: grimoireIdFixture(),
          essayId: PASSAGE_ID.parse(crypto.randomUUID()),
        }}
        essay={essay}
      />,
    );
    await page.getByText(ESSAY_COPY.sectionHeadings, { exact: true }).click();

    await page.getByRole(...named("button", ESSAY_COPY.copy)).click();

    await expect
      .element(page.getByRole("status").filter({ hasText: ESSAY_COPY.copied }))
      .toBeVisible();

    const [call] = write.mock.calls;
    requireTestCondition(call !== undefined, "Copy wrote nothing");
    const [items] = call;
    const [item] = items;
    requireTestCondition(item !== undefined, "Copy wrote no clipboard item");
    const html = await (await item.getType("text/html")).text();
    const parsed = new DOMParser().parseFromString(html, "text/html");
    const root = parsed.body.firstElementChild;
    requireTestCondition(root instanceof HTMLElement, "No pasted root");
    document.body.append(root);
    try {
      const pasted = page.elementLocator(root);

      await expect
        .element(pasted.getByText("River towns", { exact: true }))
        .toHaveStyle({ textAlign: "center" });
      await expect
        .element(pasted.getByText("Floods", { exact: true }))
        .toHaveStyle({ fontStyle: "italic" });
      await expect
        .element(
          pasted.getByText("The river rose each spring.", { exact: true }),
        )
        .toHaveStyle({ fontSize: "16px" });
      await expect
        .element(pasted.getByText(ESSAY_COPY.worksCited, { exact: true }))
        .toHaveStyle({ textAlign: "center" });
      await expect
        .element(pasted.getByText("Delta Voices", { exact: true }))
        .toHaveStyle({ fontStyle: "italic" });
      await expect
        .element(
          pasted.getByText("Lee, Ana. Delta Voices, 2004.", { exact: true }),
        )
        .toBeVisible();
    } finally {
      root.remove();
      write.mockRestore();
    }
  });

  test("the section headings switch updates the preview with keyboard and label activation", async () => {
    const section = "Floods";
    await render(
      <ExportPage
        address={{
          questId: grimoireIdFixture(),
          essayId: PASSAGE_ID.parse(crypto.randomUUID()),
        }}
        essay={{
          title: "River towns",
          body: [
            {
              id: NODE_ID.parse(crypto.randomUUID()),
              kind: "section",
              depth: 1,
              text: section,
            },
            {
              id: NODE_ID.parse(crypto.randomUUID()),
              kind: "paragraph",
              text: "The river rose each spring.",
            },
          ],
          omitted: [],
          worksCited: [],
        }}
      />,
    );

    const setting = page.getByRole(
      ...named("switch", ESSAY_COPY.sectionHeadings),
    );
    const preview = page.getByRole(...named("tabpanel", ESSAY_COPY.rich));
    const heading = preview.getByText(section, { exact: true });

    await expect.element(setting).not.toBeChecked();
    await expect.element(heading).not.toBeInTheDocument();

    setting.element().focus();
    await userEvent.keyboard(" ");

    await expect.element(setting).toBeChecked();
    await expect.element(heading).toBeVisible();

    await page.getByText(ESSAY_COPY.sectionHeadings, { exact: true }).click();

    await expect.element(setting).not.toBeChecked();
    await expect.element(heading).not.toBeInTheDocument();
  });
});
