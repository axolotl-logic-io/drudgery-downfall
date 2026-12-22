const NEWLINE = /\r\n?|[\u2028\u2029]/gu;
const BLANK_LINES = /\n{3,}/gu;
const TRAILING_SPACE = /[ \t]+\n/gu;

// A note has one paragraph per line, with room for a blank line between them.
function tidyNote(text: string): string {
  return text
    .replace(NEWLINE, "\n")
    .replace(TRAILING_SPACE, "\n")
    .replace(BLANK_LINES, "\n\n")
    .trim();
}

export { tidyNote };
