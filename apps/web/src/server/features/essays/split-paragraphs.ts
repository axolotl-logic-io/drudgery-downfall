import { PARAGRAPH_TEXT } from "@/domain/features/essays/outline.ts";

const LINE_END = /\r\n?/gu;
const BLANK_LINE = /\n[^\S\n]*\n\s*/u;

function splitParagraphs(text: string): string[] | undefined {
  const paragraphs = text
    .replace(LINE_END, "\n")
    .split(BLANK_LINE)
    .map((part) => part.trim())
    .filter(Boolean);
  return PARAGRAPH_TEXT.array().safeParse(paragraphs).data;
}

export { splitParagraphs };
