import type { PassageKind } from "@/shared/domain/passages/passage.ts";
import type { Cadence } from "@/shared/domain/streaks/streaks.ts";
import { CADENCE_COPY } from "./cadence.ts";
import { formatCount } from "./count.ts";
import { PASSAGES_COPY } from "./passages.ts";

// A passage’s search field and feedback on adding and finding spells.
const PASSAGE_PAGE_COPY = {
  search: (type: PassageKind): string =>
    `Search or add ${PASSAGES_COPY.spellName(type).withArticle}`,
  searchIn: (type: PassageKind, list: string): string =>
    `${PASSAGE_PAGE_COPY.search(type)} to ${list}`,
  add: "Add",
  hint: (type: PassageKind, cadence?: Cadence): string => {
    if (cadence !== undefined) {
      return `Type to find ${PASSAGES_COPY.spellName(type).withArticle}. Enter adds a ${CADENCE_COPY.words(cadence).adverb} task if it isn’t there.`;
    }
    return `Type to find ${PASSAGES_COPY.spellName(type).withArticle}. Enter adds it if it isn’t there.`;
  },
  // Under the field while it holds text that no spell has exactly.
  matches: (
    type: PassageKind,
    count: number,
    text: string,
    cadence?: Cadence,
  ): string => {
    let adds = `Enter adds “${text}” as a new ${PASSAGES_COPY.spellName(type).name}.`;
    if (cadence !== undefined) {
      adds = `Enter adds “${text}” as a ${CADENCE_COPY.words(cadence).adverb} task.`;
    }
    if (count === 0) {
      return adds;
    }
    if (count === 1) {
      return `1 match. ${adds}`;
    }
    return `${formatCount(count)} matches. ${adds}`;
  },
  // Under the field while it holds a spell's text exactly, which Enter
  // won't add again.
  already: (text: string, done: boolean): string => {
    if (done) {
      return `“${text}” is already done. Escape clears the search.`;
    }
    return `“${text}” is already in this passage. Escape clears the search.`;
  },
  // In place of the spells while nothing matches the search.
  noMatch: (type: PassageKind, text: string): string =>
    `No ${PASSAGES_COPY.spellName(type).name} matches “${text}”.`,
  added: (text: string, list: string): string => `Added “${text}” to ${list}.`,
};

export { PASSAGE_PAGE_COPY };
