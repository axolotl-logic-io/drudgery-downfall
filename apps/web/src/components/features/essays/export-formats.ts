import { ESSAY_COPY } from "@/copy/features/essays/essay.ts";
import type { EssayExport } from "@/domain/features/essays/essay-export.ts";
import type { EntryRun } from "@/domain/features/zotero/zotero.ts";
import { plainText } from "@/util/features/zotero/entry-text.ts";

type ExportFormat = "rich" | "plain" | "markdown" | "word";

interface ExportBlock {
  readonly key: string;
  readonly kind: "title" | "section" | "paragraph" | "works-cited" | "entry";
  readonly depth: number;
  readonly runs: readonly EntryRun[];
}

function exportBlocks(
  essay: EssayExport,
  shouldIncludeHeadings: boolean,
): ExportBlock[] {
  const blocks: ExportBlock[] = [];
  function add(
    key: string,
    kind: ExportBlock["kind"],
    text: string,
    depth = 0,
  ): void {
    blocks.push({ key, kind, depth, runs: [{ text, italic: false }] });
  }
  add("title", "title", essay.title);
  for (const block of essay.body) {
    if (block.kind === "paragraph") {
      add(block.id, block.kind, block.text);
    } else if (shouldIncludeHeadings) {
      add(block.id, block.kind, block.text, block.depth);
    }
  }
  if (essay.worksCited.length > 0) {
    add("works-cited", "works-cited", ESSAY_COPY.worksCited);
    for (const { key, entry } of essay.worksCited) {
      blocks.push({ key, kind: "entry", depth: 0, runs: entry });
    }
  }
  return blocks;
}

const UNSAFE_FILENAME = /[^\p{L}\p{M}\p{N}]+/gu;
const EDGE_DASHES = /^-+|-+$/gu;
const DEVICE_NAME = /^(?:con|prn|aux|nul|com[1-9¹²³]|lpt[1-9¹²³])$/iu;

function exportFilename(title: string, extension: "md" | "docx"): string {
  const name = Array.from(title.normalize("NFC").toLowerCase())
    .slice(0, 60)
    .join("")
    .replace(UNSAFE_FILENAME, "-")
    .replace(EDGE_DASHES, "");
  if (name === "" || DEVICE_NAME.test(name)) {
    return `essay.${extension}`;
  }
  return `${name}.${extension}`;
}

// A section inside another is indented, as in the other formats. The outermost
// sections have depth 1, and every other block 0.
function exportPlain(blocks: readonly ExportBlock[]): string {
  return blocks
    .map(
      ({ depth, runs }) =>
        `${"  ".repeat(Math.max(0, depth - 1))}${plainText(runs)}`,
    )
    .join("\n\n");
}

const MARKDOWN_INLINE =
  /[\\`*_[\]<>~|#]|&(?=(?:#x[\da-f]+|#\d+|[a-z][a-z0-9]+);)/giu;
const MARKDOWN_LIST =
  /^(?<indent>[ \t]*)(?<number>\d+)(?<mark>[.)])(?=[ \t])/gmu;
const MARKDOWN_RULE =
  /^(?<indent>[ \t]*)(?<mark>[+=-])(?=[ \t]|$|[-=]+[ \t]*$)/gmu;
const MARKDOWN_LINE = /\r?\n/gu;
const MARKDOWN_MAX_HEADING = 6;
const LEADING_SPACES = /^[ \t]+/u;
const TRAILING_SPACES = /[ \t]+$/u;

function markdownText(text: string): string {
  return text.replace(MARKDOWN_INLINE, "\\$&");
}

function markdownRun({ text, italic }: EntryRun): string {
  if (!italic || text.trim() === "") {
    return markdownText(text);
  }
  const leading = text.match(LEADING_SPACES)?.[0] ?? "";
  const trailing = text.match(TRAILING_SPACES)?.[0] ?? "";
  return `${leading}*${markdownText(text.trim())}*${trailing}`;
}

function exportMarkdown(blocks: readonly ExportBlock[]): string {
  return `${blocks
    .map(({ kind, depth, runs }) => {
      const text = runs.map(markdownRun).join("");
      if (kind === "title") {
        return `# ${text}`;
      }
      if (kind === "section" || kind === "works-cited") {
        return `${"#".repeat(Math.min(MARKDOWN_MAX_HEADING, Math.max(2, depth + 1)))} ${text}`;
      }
      return text
        .replace(MARKDOWN_LIST, "$1$2\\$3")
        .replace(MARKDOWN_RULE, "$1\\$2")
        .replace(MARKDOWN_LINE, "  \n");
    })
    .join("\n\n")}\n`;
}

const HTML_ESCAPE = /[&<>"]/gu;
const RICH_SECTION_INDENT_UNIT_EM = 0.75;
const RICH_SECTION_MAX_INDENT_LEVEL = 5;

function htmlEntity(character: string): string {
  switch (character) {
    case "&":
      return "&amp;";
    case "<":
      return "&lt;";
    case ">":
      return "&gt;";
    case '"':
      return "&quot;";
    default:
      return character;
  }
}

function escapeHtml(text: string): string {
  return text.replace(HTML_ESCAPE, htmlEntity);
}

function htmlRun({ text, italic }: EntryRun): string {
  const escaped = escapeHtml(text);
  if (italic) {
    return `<i>${escaped}</i>`;
  }
  return escaped;
}

const RICH_SHEET =
  "font-family: 'Times New Roman', Times, serif; font-size: 16px; line-height: 1.6; white-space: pre-wrap;";
const RICH_BLOCK: Readonly<Record<ExportBlock["kind"], string>> = {
  title: "margin: 0 0 0.5em; text-align: center; font-size: 1.2em;",
  section: "margin: 0; font-style: italic;",
  "works-cited": "margin: 0.5em 0 0; text-align: center;",
  entry: "margin: 0; padding-inline-start: 2em; text-indent: -2em;",
  paragraph: "margin: 0 0 0.5em; text-indent: 0;",
};

function richBlockStyle(kind: ExportBlock["kind"], depth: number): string {
  const style = RICH_BLOCK[kind];
  if (kind === "section" && depth > 1) {
    const level = Math.min(depth - 1, RICH_SECTION_MAX_INDENT_LEVEL);
    return `${style} padding-inline-start: ${level * RICH_SECTION_INDENT_UNIT_EM}em;`;
  }
  return style;
}

function exportHtml(blocks: readonly ExportBlock[]): string {
  const body = blocks
    .map(
      ({ kind, depth, runs }) =>
        `<p style="${richBlockStyle(kind, depth)}">${runs.map(htmlRun).join("")}</p>`,
    )
    .join("");
  return `<div style="${RICH_SHEET}">${body}</div>`;
}

export type { ExportBlock, ExportFormat };
export {
  exportBlocks,
  exportFilename,
  exportHtml,
  exportMarkdown,
  exportPlain,
};
