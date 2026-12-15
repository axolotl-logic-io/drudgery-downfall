import type { DayWords } from "@/components/date-words.ts";
import type { Spell } from "@/passages/spell-store.ts";
import type { LocalDate } from "@/streaks/streaks.ts";

// A date as the date dialog drafts it: its text and its day.
interface DateDraft {
  readonly text: string;
  readonly day: LocalDate;
}

// A date's row on its list: its day in words, whether it is the date just
// saved, and what opens Change date from its leaf.
interface DatedRow {
  readonly words: DayWords;
  readonly fresh: boolean;
  readonly change: (item: Spell, opener: HTMLElement) => void;
}

export type { DateDraft, DatedRow };
