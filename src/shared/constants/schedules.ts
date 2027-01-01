import type { PASSAGE_KINDS } from "@/shared/constants/passages.ts";
import { DAYS_PER_WEEK } from "@/shared/constants/time.ts";

/** Monday is 1 and Sunday is 7, as in ISO 8601. */
const EVERY_DAY: readonly number[] = Array.from({ length: DAYS_PER_WEEK }, (_, day) => day + 1);

const NO_DAYS: readonly number[] = [];

/** The days of a new item, unless someone chooses others. */
const FIRST_DAYS: Readonly<Record<(typeof PASSAGE_KINDS)[number], readonly number[]>> = {
  habit: EVERY_DAY,
  task: EVERY_DAY,
  tally: NO_DAYS,
  essay: NO_DAYS,
  "zotero-collection": NO_DAYS,
};

const FIRST_AIM = { times: 1, cadence: "daily" } as const;

const AIM_TIMES = { min: 1, max: 31 } as const;

export { AIM_TIMES, EVERY_DAY, FIRST_AIM, FIRST_DAYS, NO_DAYS };
