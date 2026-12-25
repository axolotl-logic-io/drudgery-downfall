import { createRef, type RefObject } from "react";
import { describe, expect, test } from "vitest";
import { page } from "vitest/browser";
import { render } from "vitest-browser-react";
import { setViewport } from "#tests/runners/vitest/browser/shared/stable/browser.ts";
import { requireTestCondition } from "#tests/shared/condition-test-kit.ts";
import {
  type ExportBlock,
  type ExportFormat,
  exportHtml,
} from "@/components/features/essays/export-formats.ts";
import { ExportPreview } from "@/components/features/essays/export-preview.tsx";
import { WORD_PAPER } from "@/components/features/essays/export-word.ts";

const { textSize, lineHeight, margin }: typeof WORD_PAPER = WORD_PAPER;
const { indent, sectionIndent, sectionIndentLevels }: typeof WORD_PAPER =
  WORD_PAPER;

interface Layout {
  readonly kind: ExportBlock["kind"];
  readonly depth: number;
  // In inches, as Word lays it out.
  readonly start: number;
  readonly firstLine: number;
}

// Sections go one level deeper than the last indent.
const LAYOUTS: readonly Layout[] = [
  { kind: "title", depth: 0, start: 0, firstLine: 0 },
  ...Array.from(
    { length: sectionIndentLevels + 2 },
    (_, level): Layout => ({
      kind: "section",
      depth: level + 1,
      start: Math.min(level, sectionIndentLevels) * sectionIndent,
      firstLine: 0,
    }),
  ),
  { kind: "paragraph", depth: 0, start: 0, firstLine: indent },
  { kind: "works-cited", depth: 0, start: 0, firstLine: 0 },
  { kind: "entry", depth: 0, start: indent, firstLine: -indent },
];
const BLOCKS: readonly ExportBlock[] = LAYOUTS.map(({ kind, depth }) => ({
  key: `${kind}-${depth}`,
  kind,
  depth,
  runs: [{ text: `${kind} ${depth}`, italic: false }],
}));
const STYLES = [
  "font-family",
  "font-size",
  "font-style",
  "line-height",
  "white-space",
  "text-align",
  "text-indent",
  "margin",
  "padding",
];
const VIEWPORT = { width: 1280, height: 900 };
const INCH = 96;
const POINTS_IN_INCH = 72;
const LINE: number = (textSize * INCH) / POINTS_IN_INCH;

function stylesIn(root: Element, names: readonly string[]): string[][] {
  return page
    .elementLocator(root)
    .getByRole("paragraph")
    .elements()
    .map((paragraph) => {
      const computed = getComputedStyle(paragraph);
      return [
        paragraph.textContent,
        ...names.map((name) => `${name}: ${computed.getPropertyValue(name)}`),
      ];
    });
}

async function showPreview(format: ExportFormat): Promise<HTMLElement> {
  // The Word preview narrows its indents and margins on a small screen.
  await setViewport(VIEWPORT);
  const previewRef: RefObject<HTMLDivElement | null> = createRef();
  await render(
    <ExportPreview blocks={BLOCKS} format={format} previewRef={previewRef} />,
  );
  requireTestCondition(previewRef.current !== null, "No preview");
  return previewRef.current;
}

describe("an essay's export preview", () => {
  test("shows each kind of block as the rich text copy does", async () => {
    const preview = await showPreview("rich");
    const { body } = new DOMParser().parseFromString(
      exportHtml(BLOCKS),
      "text/html",
    );
    const pasted = body.firstElementChild;
    requireTestCondition(pasted !== null, "No pasted root");
    document.body.append(pasted);
    try {
      const copied = stylesIn(pasted, STYLES);

      expect(copied).toHaveLength(BLOCKS.length);
      expect(stylesIn(preview, STYLES)).toStrictEqual(copied);
    } finally {
      pasted.remove();
    }
  });

  test("shows the Word paper's measurements", async () => {
    const preview = await showPreview("word");

    expect(
      stylesIn(preview, [
        "font-size",
        "line-height",
        "padding-left",
        "text-indent",
      ]),
    ).toStrictEqual(
      LAYOUTS.map(({ kind, depth, start, firstLine }) => [
        `${kind} ${depth}`,
        `font-size: ${LINE}px`,
        `line-height: ${LINE * lineHeight}px`,
        `padding-left: ${start * INCH}px`,
        `text-indent: ${firstLine * INCH}px`,
      ]),
    );
    expect(
      Array.from(preview.children, (sheet) => getComputedStyle(sheet).padding),
    ).toStrictEqual([`${margin * INCH}px`, `${margin * INCH}px`]);
  });
});
