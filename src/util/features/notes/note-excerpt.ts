const EXCERPT_MAX = 60;
const LINE = /^.*$/mu;

// The start of a note's first line, to name the note in a button's label.
// Whole characters only, so an emoji is never cut in half.
function noteExcerpt(text: string): string {
  const line = LINE.exec(text)?.[0].trim() ?? "";
  const characters = Array.from(line);
  if (characters.length <= EXCERPT_MAX) {
    return line;
  }
  return `${characters.slice(0, EXCERPT_MAX).join("").trimEnd()}…`;
}

export { noteExcerpt };
