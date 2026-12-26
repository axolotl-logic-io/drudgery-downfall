const EXCERPT_MAX = 60;
const LINE = /^.*$/mu;

function noteExcerpt(text: string): string {
  const line = LINE.exec(text)?.[0].trim() ?? "";
  const characters = Array.from(line);
  if (characters.length <= EXCERPT_MAX) {
    return line;
  }
  return `${characters.slice(0, EXCERPT_MAX).join("").trimEnd()}…`;
}

export { noteExcerpt };
