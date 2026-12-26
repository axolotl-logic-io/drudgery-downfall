import type {
  EntryRun,
  WorksCitedEntry,
} from "@/domain/features/zotero/zotero.ts";
import { plainText } from "@/shared/features/zotero/entry-text.ts";

const TAG = /<(?<closing>\/?)(?<name>[a-z][a-z0-9]*)(?<attributes>[^>]*)>/giu;
const ENTITY = /&(?<name>#x[\da-f]+|#\d+|[a-z]+);/giu;
const SPACES = /\s+/gu;
const ITALIC_STYLE = /font-style\s*:\s*italic/iu;
const NORMAL_STYLE = /font-style\s*:\s*normal/iu;
const OPENING_MARKS = /^[\s"'“‘«([]+/u;
const LEADING_ARTICLE = /^(?:the|an|a)\s+/iu;
const HIGHEST_CODE_POINT = 0x10_ff_ff;
const LONE_SURROGATE = /^\p{Surrogate}$/u;

const NAMED_ENTITIES: Readonly<Record<string, string>> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: " ",
  ndash: "–",
  mdash: "—",
  hellip: "…",
  lsquo: "‘",
  rsquo: "’",
  ldquo: "“",
  rdquo: "”",
};

const EMPTY_TAGS: ReadonlySet<string> = new Set(["br", "hr", "img", "wbr"]);
const ITALIC_TAGS: ReadonlySet<string> = new Set(["i", "em", "cite"]);

function decoded(text: string): string {
  return text.replace(ENTITY, (whole: string, name: string): string => {
    const lower = name.toLowerCase();
    let code: number | undefined;
    if (lower.startsWith("#x")) {
      code = Number.parseInt(lower.slice(2), 16);
    } else if (lower.startsWith("#")) {
      code = Number.parseInt(lower.slice(1), 10);
    } else {
      return NAMED_ENTITIES[lower] ?? whole;
    }
    if (code === 0 || code > HIGHEST_CODE_POINT) {
      return whole;
    }
    const character = String.fromCodePoint(code);
    return LONE_SURROGATE.test(character) ? whole : character;
  });
}

function isItalicInside(
  name: string,
  attributes: string,
  isItalicAround: boolean,
): boolean {
  if (ITALIC_TAGS.has(name)) {
    return true;
  }
  if (ITALIC_STYLE.test(attributes)) {
    return true;
  }
  if (NORMAL_STYLE.test(attributes)) {
    return false;
  }
  return isItalicAround;
}

function tidied(runs: readonly EntryRun[]): WorksCitedEntry {
  const tidy: EntryRun[] = [];
  for (const run of runs) {
    let text = run.text.replace(SPACES, " ");
    const previous = tidy.at(-1);
    if (previous === undefined || previous.text.endsWith(" ")) {
      text = text.trimStart();
    }
    if (text !== "" && previous?.italic === run.italic) {
      tidy[tidy.length - 1] = { ...previous, text: previous.text + text };
    } else if (text !== "") {
      tidy.push({ text, italic: run.italic });
    }
  }
  const last = tidy.at(-1);
  if (last !== undefined) {
    const text = last.text.trimEnd();
    if (text === "") {
      tidy.pop();
    } else {
      tidy[tidy.length - 1] = { ...last, text };
    }
  }
  return tidy;
}

function entryFromBib(html: string): WorksCitedEntry {
  const runs: EntryRun[] = [];
  const italics: boolean[] = [false];
  let at = 0;
  for (const match of html.matchAll(TAG)) {
    const {
      closing = "",
      name: tag = "",
      attributes = "",
    } = match.groups ?? {};
    runs.push({
      text: decoded(html.slice(at, match.index)),
      italic: italics.at(-1) === true,
    });
    at = match.index + match[0].length;
    const name = tag.toLowerCase();
    if (name === "div" || name === "p" || name === "br") {
      runs.push({ text: " ", italic: italics.at(-1) === true });
    }
    const empty = EMPTY_TAGS.has(name) || attributes.trimEnd().endsWith("/");
    if (!empty && closing === "/" && italics.length > 1) {
      italics.pop();
    } else if (!empty && closing === "") {
      italics.push(isItalicInside(name, attributes, italics.at(-1) === true));
    }
  }
  runs.push({ text: decoded(html.slice(at)), italic: italics.at(-1) === true });
  return tidied(runs);
}

const COLLATOR = new Intl.Collator("en", {
  sensitivity: "base",
  numeric: true,
});

function sortText(entry: WorksCitedEntry): string {
  return plainText(entry)
    .replace(OPENING_MARKS, "")
    .replace(LEADING_ARTICLE, "");
}

function inWorksCitedOrder<
  Reference extends { readonly entry: WorksCitedEntry; readonly key: string },
>(references: readonly Reference[]): Reference[] {
  const keyed = references.map((reference) => ({
    reference,
    text: sortText(reference.entry),
  }));
  keyed.sort(
    (first, second) =>
      COLLATOR.compare(first.text, second.text) ||
      COLLATOR.compare(
        plainText(first.reference.entry),
        plainText(second.reference.entry),
      ) ||
      first.reference.key.localeCompare(second.reference.key),
  );
  return keyed.map(({ reference }) => reference);
}

export { entryFromBib, inWorksCitedOrder };
