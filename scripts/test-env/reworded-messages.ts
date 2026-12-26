import {
  type MessageFormatElement,
  parse,
  TYPE,
} from "@formatjs/icu-messageformat-parser";
import { printAST } from "@formatjs/icu-messageformat-parser/printer.js";

interface Messages {
  readonly [key: string]: string | Messages;
}

const LETTER = /[a-z]/giu;
// An accent on every letter changes each word, but not its width.
const ACCENT = "\u0301";

function rewordText(text: string): string {
  return text.replaceAll(LETTER, `$&${ACCENT}`);
}

function rewordElement(element: MessageFormatElement): MessageFormatElement {
  switch (element.type) {
    case TYPE.literal:
      return { ...element, value: rewordText(element.value) };
    case TYPE.tag:
      return { ...element, children: element.children.map(rewordElement) };
    case TYPE.plural:
    case TYPE.select:
      return {
        ...element,
        options: Object.fromEntries(
          Object.entries(element.options).map(([branch, option]) => [
            branch,
            { ...option, value: option.value.map(rewordElement) },
          ]),
        ),
      };
    default:
      return element;
  }
}

/** Changes every letter that people read, and keeps values, branches and tags. */
function rewordMessages(messages: Messages): Messages {
  return Object.fromEntries(
    Object.entries(messages).map(([key, message]) => [
      key,
      typeof message === "string"
        ? printAST(parse(message).map(rewordElement))
        : rewordMessages(message),
    ]),
  );
}

export { rewordMessages };
