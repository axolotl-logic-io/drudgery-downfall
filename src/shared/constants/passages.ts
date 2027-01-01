// Each goal has one passage of each of these kinds, and people can't add or
// rename one.
const LIST_PASSAGE_KINDS = ["habit", "task", "tally"] as const;

const PASSAGE_KINDS = [...LIST_PASSAGE_KINDS, "zotero-collection", "essay"] as const;

// The kinds that the database can hold. The site shows only the kinds above, and
// a later release must delete the rows of the others.
const STORED_LIST_PASSAGE_KINDS = ["habit", "task", "tally"] as const;
const STORED_PASSAGE_KINDS = [...STORED_LIST_PASSAGE_KINDS, "zotero-collection", "essay"] as const;

const PASSAGE_WORD_MAX = 80;
const TASK_LINE_MAX = 200;

const SPLIT_PARTS = { min: 2, max: 20 } as const;

export {
  LIST_PASSAGE_KINDS,
  PASSAGE_KINDS,
  PASSAGE_WORD_MAX,
  SPLIT_PARTS,
  STORED_LIST_PASSAGE_KINDS,
  STORED_PASSAGE_KINDS,
  TASK_LINE_MAX,
};
