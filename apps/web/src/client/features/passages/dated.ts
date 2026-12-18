import type { LocalDate } from "@/shared/domain/streaks/streaks.ts";
import type { DayWords } from "@/shared/presentation/dates/date-words.ts";

// A date as the date dialog drafts it: its text and its day.
interface DateDraft {
  readonly text: string;
  readonly day: LocalDate;
}

// A date's day in words and whether it is the date just saved.
interface DatedRow {
  readonly words: DayWords;
  readonly fresh: boolean;
}

export type { DateDraft, DatedRow };
