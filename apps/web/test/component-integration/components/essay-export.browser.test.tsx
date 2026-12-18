import { describe, expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import { render } from "vitest-browser-react";
import { ExportPage } from "@/client/features/essays/export-page.tsx";
import { NODE_ID } from "@/shared/domain/essays/outline.ts";
import { PASSAGE_ID } from "@/shared/domain/passages/passage.ts";
import { ESSAY_COPY } from "@/shared/presentation/copy/essay.ts";
import { grimoireIdFixture } from "../../support/id-fixtures.ts";
import { named } from "../../support/stable/named.ts";

describe("essay export", () => {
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
