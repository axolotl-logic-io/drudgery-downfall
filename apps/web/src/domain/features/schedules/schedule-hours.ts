interface ScheduleHours {
  readonly days: readonly number[];
  readonly startMinute: number;
  readonly endMinute: number;
}

// A moment as a schedule sees it: its weekday and minute of the day.
interface WeekTime {
  readonly weekday: number;
  readonly minute: number;
}

export type { ScheduleHours, WeekTime };
