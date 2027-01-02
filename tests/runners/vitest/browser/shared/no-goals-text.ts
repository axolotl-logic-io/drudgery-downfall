import { t } from "#tests/shared/site-text.ts";
import { wordsInTag } from "#tests/shared/words-in-tag.ts";

/** What someone without an active goal reads first. */
const FIRST_STEP = t.markup("home.noGoals", { add: (words) => words });

/** The words in it that are a button. */
const ADD_GOALS = wordsInTag(t.raw("home.noGoals"), "add");

export { ADD_GOALS, FIRST_STEP };
