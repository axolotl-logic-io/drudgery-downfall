const PASSAGE_WORD_MAX = 80;
const TASK_LINE_MAX = 200;

// The longest Quick Add text, in characters, once trimmed: a task's limit.
const QUICK_ADD_MAX_LENGTH: number = TASK_LINE_MAX;

// How many list items a split can make from one.
const SPLIT_PARTS = { min: 2, max: 20 } as const;

export { PASSAGE_WORD_MAX, QUICK_ADD_MAX_LENGTH, SPLIT_PARTS, TASK_LINE_MAX };
