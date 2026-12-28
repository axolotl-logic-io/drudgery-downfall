import { cleanLine } from "./clean-text.ts";

/** One "Name: value" line for each field that has a value. */
function fieldLines(
  fields: readonly (readonly [name: string, value: number | string | null])[],
): string {
  // A value on its own line can't pass for another field.
  return fields
    .filter(([, value]) => value !== null)
    .map(([name, value]) => `${name}: ${cleanLine(String(value))}`)
    .join("\n");
}

/** Moves longer text in from the edge, so no line can pass for a field. */
function textBlock(name: string, text: string): string {
  return `${name}:\n${text.replaceAll(/^/gmu, "  ")}`;
}

export { fieldLines, textBlock };
