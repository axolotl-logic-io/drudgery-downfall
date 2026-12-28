// A report can hold text that a stranger sent to the site. Control characters
// in it could move the cursor or change what the terminal shows, and direction
// marks could reorder it.
const CONTROLS = /[\p{Cc}\p{Bidi_Control}]/gu;
const CONTROLS_IN_LINES = /[^\P{Cc}\n\t]|\p{Bidi_Control}/gu;
// JSON already escapes the other control characters.
const CONTROLS_IN_JSON = /[\u007f-\u009f]|\p{Bidi_Control}/gu;
const HEX = 16;
const ESCAPE_LENGTH = 4;

/** Makes text safe to print on one line. */
function cleanLine(text: string): string {
  return text.replaceAll(CONTROLS, " ");
}

/** Makes text safe to print, and keeps its lines. */
function cleanLines(text: string): string {
  return text.replaceAll(CONTROLS_IN_LINES, " ");
}

function cleanJson(value: object): string {
  return JSON.stringify(value, null, 2).replaceAll(
    CONTROLS_IN_JSON,
    (character: string) =>
      `\\u${character.charCodeAt(0).toString(HEX).padStart(ESCAPE_LENGTH, "0")}`,
  );
}

export { cleanJson, cleanLine, cleanLines };
