"use client";

import type { JSX, RefObject } from "react";
import { mergeClasses } from "@/components/base/merge-classes.ts";
import {
  type ExportBlock,
  type ExportFormat,
  exportMarkdown,
  exportPlain,
} from "@/components/features/essays/export-formats.ts";

const SECTION_INDENT = [
  "",
  "",
  "ps-[min(0.25in,25%)]",
  "ps-[min(0.5in,25%)]",
  "ps-[min(0.75in,25%)]",
  "ps-[min(1.0in,25%)]",
  "ps-[min(1.25in,25%)]",
];
const RICH_INDENT = ["", "", "ps-3", "ps-6", "ps-9", "ps-12", "ps-15"];
const PREVIEW_SURFACE =
  "rounded-control border border-line bg-field text-foreground";
const WORD_SHEET = `${PREVIEW_SURFACE} whitespace-pre-wrap p-export-paper font-export-serif text-export-word not-first:mt-3`;

function previewAppearance(format: ExportFormat): string {
  if (format === "word") {
    return "";
  }
  return `${PREVIEW_SURFACE} px-4 py-3`;
}

// The rich preview takes the look of each kind of block from essay-layout.css,
// which matches the copied text. Only the indent of a section inside another
// is set here.
function richLayout({ kind, depth }: ExportBlock): string | undefined {
  if (kind !== "section" || depth < 2) {
    return undefined;
  }
  return RICH_INDENT[Math.min(depth, RICH_INDENT.length - 1)];
}

// The Word preview follows the paper's own layout, block by block.
function wordLayout({ kind, depth }: ExportBlock): string {
  if (kind === "section") {
    return `italic ${SECTION_INDENT[Math.min(depth, SECTION_INDENT.length - 1)] ?? ""}`;
  }
  if (kind === "title" || kind === "works-cited") {
    return "text-center";
  }
  if (kind === "paragraph") {
    return "indent-export-hanging";
  }
  return "ps-export-hanging -indent-export-hanging";
}

function previewBlock(
  { key, kind, runs }: ExportBlock,
  layout: string | undefined,
): JSX.Element {
  let offset = 0;
  return (
    <p key={key} data-kind={kind} className={layout}>
      {runs.map(({ text, italic }) => {
        const from = offset;
        offset += text.length;
        if (italic) {
          return <i key={from}>{text}</i>;
        }
        return <span key={from}>{text}</span>;
      })}
    </p>
  );
}

// The works cited start a sheet of their own.
function wordSheets(blocks: readonly ExportBlock[]): readonly ExportBlock[][] {
  const works = blocks.findIndex(({ kind }) => kind === "works-cited");
  if (works === -1) {
    return [[...blocks]];
  }
  return [blocks.slice(0, works), blocks.slice(works)];
}

function ExportPreview({
  blocks,
  format,
  previewRef,
}: {
  readonly blocks: readonly ExportBlock[];
  readonly format: ExportFormat;
  readonly previewRef: RefObject<HTMLDivElement | null>;
}): JSX.Element {
  return (
    <div
      ref={previewRef}
      tabIndex={-1}
      className={mergeClasses(
        "min-w-0 wrap-anywhere",
        previewAppearance(format),
      )}
      data-format={format}
    >
      {format === "rich" && (
        <div data-rich-export-preview="">
          {blocks.map((block) => previewBlock(block, richLayout(block)))}
        </div>
      )}
      {format === "plain" && (
        <pre className="m-0 whitespace-pre-wrap font-inherit">
          {exportPlain(blocks)}
        </pre>
      )}
      {format === "markdown" && (
        <pre className="m-0 font-export-mono text-sm leading-export-code whitespace-pre-wrap">
          {exportMarkdown(blocks)}
        </pre>
      )}
      {format === "word" &&
        wordSheets(blocks).map((sheet) => (
          <div key={sheet[0]?.key} className={WORD_SHEET}>
            {sheet.map((block) => previewBlock(block, wordLayout(block)))}
          </div>
        ))}
    </div>
  );
}

export { ExportPreview };
