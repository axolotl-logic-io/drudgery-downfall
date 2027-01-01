import type { WorksCitedEntry } from "@/domain/features/essays/works-cited.ts";
import { plainText } from "@/shared/features/essays/entry-text.ts";

const OPENING_MARKS = /^[\s"'“‘«([]+/u;
const LEADING_ARTICLE = /^(?:the|an|a)\s+/iu;

const COLLATOR = new Intl.Collator("en", {
  sensitivity: "base",
  numeric: true,
});

function sortText(entry: WorksCitedEntry): string {
  return plainText(entry).replace(OPENING_MARKS, "").replace(LEADING_ARTICLE, "");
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
      COLLATOR.compare(plainText(first.reference.entry), plainText(second.reference.entry)) ||
      first.reference.key.localeCompare(second.reference.key),
  );
  return keyed.map(({ reference }) => reference);
}

export { inWorksCitedOrder };
