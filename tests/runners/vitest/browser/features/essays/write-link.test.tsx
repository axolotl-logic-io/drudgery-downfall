import type { JSX } from "react";
import { hydrateRoot } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { describe, expect, onTestFinished, test, vi } from "vitest";
import { type Locator, page, userEvent } from "vitest/browser";
import { renderInSite } from "#tests/runners/vitest/browser/shared/render-in-site-test-kit.tsx";
import { SiteWrapper } from "#tests/runners/vitest/browser/shared/site-wrapper-test-kit.tsx";
import {
  sampleGoalId,
  sampleNodeId,
  samplePassageId,
  sampleUserId,
} from "#tests/runners/vitest/shared/id-test-kit.ts";
import { t } from "#tests/shared/site-text.ts";
import { named } from "#tests/shared/stable/named.ts";
import type { OutlineNode } from "@/domain/features/essays/outline.ts";
import { EssayPage } from "@/web/features/essays/essay-page.tsx";
import { paragraphPath } from "@/web/shared/features/essays/essay-path.ts";

const ADDRESS = { goalId: sampleGoalId(), essayId: samplePassageId() };
const VIEWER = sampleUserId();
const SECTION: OutlineNode = {
  id: sampleNodeId(),
  kind: "section",
  parentId: null,
  name: "Floods",
};
const FIRST = paragraph(null, "Marks on the wall.");
const INSIDE = paragraph(SECTION.id, "Maps of the river.");
const LAST = paragraph(null, "Levees in spring.");
const NODES = [FIRST, SECTION, INSIDE, LAST];

function paragraph(
  parentId: OutlineNode["parentId"],
  content: string,
): Extract<OutlineNode, { kind: "paragraph" }> {
  return { id: sampleNodeId(), kind: "paragraph", parentId, content };
}

function essay(nodes: readonly OutlineNode[]): JSX.Element {
  return (
    <EssayPage
      address={ADDRESS}
      viewer={VIEWER}
      outline={{
        nodes,
        previews: Object.fromEntries([FIRST, INSIDE, LAST].map(({ id, content }) => [id, content])),
        lastEdited: LAST.id,
      }}
    />
  );
}

function write(): Locator {
  return page.getByRole(...named("link", t("essay.write")));
}

function pathTo({ id }: OutlineNode): string {
  return paragraphPath(ADDRESS, { id });
}

/** Keeps the page in place, as it is when a link opens in another tab. */
function stayOnPage(): void {
  function stay(event: Event): void {
    event.preventDefault();
  }
  addEventListener("click", stay, { capture: true });
  onTestFinished(() => {
    removeEventListener("click", stay, { capture: true });
  });
}

describe("the essay's Write link", () => {
  test("starts the first paragraph of an essay that has none", async () => {
    await renderInSite(essay([SECTION]));

    await expect
      .element(write())
      .toHaveAttribute("href", paragraphPath(ADDRESS, { place: { kind: "end" } }));
  });

  test("opens the only paragraph", async () => {
    vi.spyOn(Math, "random").mockReturnValue(0.99);
    await renderInSite(essay([SECTION, INSIDE]));

    await expect.element(write()).toHaveAttribute("href", pathTo(INSIDE));
  });

  test("chooses again after each press, with the mouse or the keyboard", async () => {
    stayOnPage();
    const random = vi.spyOn(Math, "random").mockReturnValue(0.1);
    await renderInSite(essay(NODES));

    await expect.element(write()).toHaveAttribute("href", pathTo(FIRST));

    random.mockReturnValue(0.9);
    await write().click();

    await expect.element(write()).toHaveAttribute("href", pathTo(LAST));

    random.mockReturnValue(0.5);
    await userEvent.keyboard("{Enter}");

    await expect.element(write()).toHaveAttribute("href", pathTo(INSIDE));

    random.mockReturnValue(0.1);
    await write().click({ button: "middle" });

    await expect.element(write()).toHaveAttribute("href", pathTo(FIRST));
  });

  test("can open a paragraph in a folded section", async () => {
    vi.spyOn(Math, "random").mockReturnValue(0.5);
    await renderInSite(essay(NODES));
    await page.getByRole(...named("button", SECTION.name)).click();

    await expect.element(page.getByText(INSIDE.content)).not.toBeInTheDocument();
    await expect.element(write()).toHaveAttribute("href", pathTo(INSIDE));
  });

  test("starts as the server rendered it", async () => {
    vi.spyOn(Math, "random").mockReturnValue(0.9);
    const ui = <SiteWrapper>{essay(NODES)}</SiteWrapper>;
    const container = document.createElement("div");
    container.append(document.createRange().createContextualFragment(renderToString(ui)));
    document.body.append(container);

    await expect.element(write()).toHaveAttribute("href", pathTo(FIRST));

    const onRecoverableError = vi.fn<(error: unknown) => void>();
    const root = hydrateRoot(container, ui, { onRecoverableError });
    onTestFinished(() => {
      root.unmount();
      container.remove();
    });

    await expect.element(write()).toHaveAttribute("href", pathTo(LAST));
    expect(onRecoverableError).not.toHaveBeenCalled();
  });
});
