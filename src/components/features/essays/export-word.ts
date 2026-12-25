import {
  AlignmentType,
  Document,
  type IParagraphOptions,
  type IRunOptions,
  Packer,
  Paragraph,
  TextRun,
} from "docx";
import type { ExportBlock } from "@/components/features/essays/export-formats.ts";

// The paper's measurements. Its preview shows the same ones in CSS. Lengths are
// in inches, the text size in points, and the line height in lines.
const WORD_PAPER = {
  textSize: 12,
  lineHeight: 2,
  margin: 1,
  indent: 0.5,
  sectionIndent: 0.25,
  sectionIndentLevels: 5,
} as const;
// Word's own units for an inch, a point of text size and a single line.
const INCH = 1440;
const POINT = 2;
const LINE = 240;
const MARGIN: number = WORD_PAPER.margin * INCH;
const INDENT: number = WORD_PAPER.indent * INCH;
const LETTER_WIDTH = 8.5;
const LETTER_HEIGHT = 11;
const MAX_OUTLINE_LEVEL = 8;
const LINE_BREAK = /\r?\n/u;

function xmlText(text: string): string {
  return Array.from(text)
    .filter(
      (character) =>
        character === "\t" ||
        character === "\n" ||
        character === "\r" ||
        (character >= " " && character <= "\uD7FF") ||
        (character >= "\uE000" && character <= "\uFFFD") ||
        character.length === 2,
    )
    .join("");
}

function wordParagraph({ kind, depth, runs }: ExportBlock): Paragraph {
  const options: IParagraphOptions = {
    children: runs.flatMap(({ text, italic }) =>
      xmlText(text)
        .split(LINE_BREAK)
        .map((line, index) => {
          const run: IRunOptions = {
            text: line,
            italics: italic || kind === "section",
            break: Number(index > 0),
          };
          return new TextRun(run);
        }),
    ),
  };
  switch (kind) {
    case "title":
    case "works-cited":
      return new Paragraph({
        ...options,
        alignment: AlignmentType.CENTER,
        keepNext: true,
        pageBreakBefore: kind === "works-cited",
      });
    case "section":
      return new Paragraph({
        ...options,
        indent: {
          left:
            Math.min(depth - 1, WORD_PAPER.sectionIndentLevels) *
            WORD_PAPER.sectionIndent *
            INCH,
        },
        outlineLevel: Math.min(depth - 1, MAX_OUTLINE_LEVEL),
        keepNext: true,
      });
    case "entry":
      return new Paragraph({
        ...options,
        indent: { left: INDENT, hanging: INDENT },
        keepLines: true,
      });
    case "paragraph":
      return new Paragraph({ ...options, indent: { firstLine: INDENT } });
    default:
      throw new Error(`Unknown block: ${kind satisfies never}`);
  }
}

async function exportWord(blocks: readonly ExportBlock[]): Promise<Blob> {
  const document = new Document({
    styles: {
      default: {
        document: {
          run: { font: "Times New Roman", size: WORD_PAPER.textSize * POINT },
          paragraph: {
            spacing: {
              line: WORD_PAPER.lineHeight * LINE,
              before: 0,
              after: 0,
            },
          },
        },
      },
    },
    sections: [
      {
        properties: {
          page: {
            size: { width: LETTER_WIDTH * INCH, height: LETTER_HEIGHT * INCH },
            margin: {
              top: MARGIN,
              bottom: MARGIN,
              left: MARGIN,
              right: MARGIN,
            },
          },
        },
        children: blocks.map(wordParagraph),
      },
    ],
  });
  return await Packer.toBlob(document);
}

export { exportWord, WORD_PAPER };
