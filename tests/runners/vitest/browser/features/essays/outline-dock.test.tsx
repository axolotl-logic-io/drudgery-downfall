import { NextIntlClientProvider } from "next-intl";
import { describe, expect, test } from "vitest";
import { page } from "vitest/browser";
import messages from "#messages/en.json" with { type: "json" };
import { renderInSite } from "#tests/runners/vitest/browser/shared/render-in-site-test-kit.tsx";
import { setViewport } from "#tests/runners/vitest/browser/shared/stable/browser.ts";
import {
  sampleGoalId,
  samplePassageId,
  sampleUserId,
} from "#tests/runners/vitest/shared/id-test-kit.ts";
import { NARROWEST_VIEWPORT, sidewaysScrolls } from "#tests/shared/sideways-scroll-test-kit.ts";
import { t } from "#tests/shared/site-text.ts";
import { named } from "#tests/shared/stable/named.ts";
import { SITE_LOCALE } from "@/i18n/site-locale.ts";
import { EssayPage } from "@/web/features/essays/essay-page.tsx";

/** The space that the goal page leaves on each side of the outline. */
const PAGE_MARGIN = 32;
const CLEAR_SPACE = 8;

interface DockLabels {
  readonly write: string;
  readonly paragraph: string;
  readonly section: string;
}

const LABELS: readonly { readonly name: string; readonly labels: DockLabels }[] = [
  {
    name: "its own labels",
    labels: {
      write: t("essay.write"),
      paragraph: t("essay.paragraph"),
      section: t("essay.section"),
    },
  },
  {
    name: "a longer translation",
    labels: {
      write: "Schreiben",
      paragraph: "+ Absatz hinzufügen",
      section: "+ Abschnitt hinzufügen",
    },
  },
];

async function renderOutline(labels: DockLabels): Promise<void> {
  await renderInSite(
    <NextIntlClientProvider
      locale={SITE_LOCALE}
      messages={{ ...messages, essay: { ...messages.essay, ...labels } }}
    >
      <div style={{ paddingInline: PAGE_MARGIN }}>
        <EssayPage
          address={{ goalId: sampleGoalId(), essayId: samplePassageId() }}
          viewer={sampleUserId()}
          outline={{ nodes: [], previews: {}, lastEdited: undefined }}
        />
      </div>
    </NextIntlClientProvider>,
  );
}

function textBox(button: Element): DOMRect {
  const range = document.createRange();
  range.selectNodeContents(button);
  return range.getBoundingClientRect();
}

describe("the bar below the essay outline on the narrowest screen", () => {
  test.for(LABELS)("keeps $name inside separate buttons", async ({ labels }) => {
    await setViewport(NARROWEST_VIEWPORT);
    await renderOutline(labels);
    const dock = page.getByRole(...named("group", t("essay.dock")));

    await expect.element(dock.getByText(labels.section)).toBeVisible();
    const buttons = [labels.write, labels.paragraph, labels.section].map((label) =>
      dock.getByText(label).element(),
    );
    const boxes = buttons.map((button) => button.getBoundingClientRect());
    for (const [index, button] of buttons.entries()) {
      const text = textBox(button);
      const box = button.getBoundingClientRect();
      expect(text.left).toBeGreaterThanOrEqual(box.left);
      expect(text.right).toBeLessThanOrEqual(box.right);
      expect(text.top).toBeGreaterThanOrEqual(box.top);
      expect(text.bottom).toBeLessThanOrEqual(box.bottom);
      const next = boxes[index + 1];
      if (next !== undefined) {
        expect(next.left - box.right).toBeGreaterThanOrEqual(CLEAR_SPACE);
      }
    }
    expect(boxes.at(-1)?.right).toBeLessThanOrEqual(dock.element().getBoundingClientRect().right);
    expect(sidewaysScrolls()).toStrictEqual([]);
  });
});
