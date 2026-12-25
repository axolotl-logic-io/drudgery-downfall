import { PASSAGES_COPY } from "@/copy/features/passages/passages.ts";
import type { PassageKind } from "@/domain/features/passages/passage.ts";

const ADD = "Add";

// A passage page's add field and its feedback on adding tasks.
const PASSAGE_PAGE_COPY = {
  add: ADD,
  added: (text: string, passage: string): string =>
    `Added “${text}” to ${passage}.`,
  // Under the add field while the passage has no task, by its kind.
  empty: (kind: PassageKind): string => {
    if (kind === "tally") {
      return `To count something each day, write its name in ${PASSAGES_COPY.wordsOf(kind).addTask} above, then select ${ADD}.`;
    }
    return `To add a task, write it in ${PASSAGES_COPY.addTask} above, then select ${ADD}.`;
  },
} as const;

export { PASSAGE_PAGE_COPY };
