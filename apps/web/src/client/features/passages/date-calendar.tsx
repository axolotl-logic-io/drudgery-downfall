"use client";

import {
  type JSX,
  type KeyboardEvent,
  type MouseEvent,
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
} from "react";
import { Button } from "@/client/shared/ui/button.tsx";
import {
  addMonths,
  monthStart,
  monthWeeks,
} from "@/shared/domain/passages/dates.ts";
import { addDays, type LocalDate } from "@/shared/domain/streaks/streaks.ts";
import { formatCount } from "@/shared/presentation/copy/count.ts";
import { DATES_COPY } from "@/shared/presentation/copy/dates.ts";
import {
  monthName,
  weekdayOf,
} from "@/shared/presentation/dates/calendar-days.ts";
import { dayWords } from "@/shared/presentation/dates/date-words.ts";

const COPY: typeof DATES_COPY.dialog = DATES_COPY.dialog;
const WEEK_DAYS = 7;
const DAY = /^\d{4}-\d{2}-\d{2}$/u;

// The day a key moves focus to from day, or undefined for a key that
// moves nothing.
function movedTo(key: string, day: LocalDate): LocalDate | undefined {
  switch (key) {
    case "ArrowLeft":
      return addDays(day, -1);
    case "ArrowRight":
      return addDays(day, 1);
    case "ArrowUp":
      return addDays(day, -WEEK_DAYS);
    case "ArrowDown":
      return addDays(day, WEEK_DAYS);
    case "PageUp":
      return addMonths(day, -1);
    case "PageDown":
      return addMonths(day, 1);
    default:
      return undefined;
  }
}

// A month of days to choose one from, Monday first, with buttons for the
// months before and after it. Today is marked and the chosen day filled.
// One day at a time takes Tab: the chosen day, or the day the arrow keys
// moved to. The arrow keys move a day or a week, Page Up and Page Down a
// month, each into the month it lands in, and Enter or Space chooses the
// day. Screen readers hear each day's full date, today as the current
// date and the chosen day as pressed. The chosen day takes focus when the
// calendar opens.
function DateCalendar({
  label,
  chosen,
  today,
  onChoose,
}: {
  // What the calendar chooses, over it.
  readonly label: string;
  readonly chosen: LocalDate;
  readonly today: LocalDate;
  readonly onChoose: (day: LocalDate) => void;
}): JSX.Element {
  const headingId = useId();
  const keysId = useId();
  const gridRef = useRef<HTMLTableElement>(null);
  const [focused, setFocused] = useState<LocalDate>(chosen);
  const [month, setMonth] = useState<LocalDate>(() => monthStart(chosen));
  // Whether the focused day takes focus once it shows.
  const movedRef = useRef<boolean>(false);
  useEffect(() => {
    if (!movedRef.current) {
      return;
    }
    movedRef.current = false;
    gridRef.current
      ?.querySelector<HTMLButtonElement>(`[data-day="${focused}"]`)
      ?.focus();
  });
  const showMonth = useCallback(
    (count: number): void => {
      const next = addMonths(month, count);
      setMonth(next);
      setFocused(addMonths(focused, count));
    },
    [focused, month],
  );
  const previous = useCallback((): void => {
    showMonth(-1);
  }, [showMonth]);
  const next = useCallback((): void => {
    showMonth(1);
  }, [showMonth]);
  const move = useCallback(
    (event: KeyboardEvent<HTMLButtonElement>): void => {
      const day = movedTo(event.key, focused);
      if (day === undefined) {
        return;
      }
      event.preventDefault();
      movedRef.current = true;
      setFocused(day);
      setMonth(monthStart(day));
    },
    [focused],
  );
  const choose = useCallback(
    (event: MouseEvent<HTMLButtonElement>): void => {
      const { day } = event.currentTarget.dataset;
      if (day !== undefined && DAY.test(day)) {
        setFocused(day);
        setMonth(monthStart(day));
        onChoose(day);
      }
    },
    [onChoose],
  );
  const weeks = monthWeeks(month);
  const [firstWeek = []] = weeks;
  return (
    <fieldset className="m-0 grid min-w-0 gap-1.5 border-0 p-0">
      <legend className="p-0 font-medium text-sm">{label}</legend>
      <div className="grid min-w-0 gap-1 rounded-control border border-line/50 p-1.5">
        <div className="flex items-center gap-1 ps-1.5">
          <h3
            id={headingId}
            className="me-auto font-heading font-semibold text-base"
            aria-live="polite"
          >
            {monthName(month)}
          </h3>
          <Button
            variant="icon"
            icon="chevron-left"
            size="sm"
            label={COPY.previousMonth}
            onClick={previous}
          />
          <Button
            variant="icon"
            icon="chevron-right"
            size="sm"
            label={COPY.nextMonth}
            onClick={next}
          />
        </div>
        <table
          ref={gridRef}
          className="w-full table-fixed border-collapse"
          aria-labelledby={headingId}
          aria-describedby={keysId}
        >
          <thead>
            <tr>
              {firstWeek.map((day) => (
                <th
                  key={day}
                  scope="col"
                  abbr={weekdayOf(day)}
                  className="pb-0.5 text-center font-semibold text-muted text-xs"
                >
                  {weekdayOf(day).slice(0, 1)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {weeks.map((week) => (
              <tr key={week[0]}>
                {week.map((day) => {
                  let current: "date" | undefined;
                  if (day === today) {
                    current = "date";
                  }
                  let tabIndex = -1;
                  if (day === focused) {
                    tabIndex = 0;
                  }
                  return (
                    <td key={day} className="p-px text-center">
                      <Button
                        variant="cell"
                        className="not-disabled:hover:bg-foreground/10 aria-pressed:bg-primary aria-pressed:font-bold aria-pressed:text-on-primary aria-pressed:hover:bg-primary aria-[current=date]:inset-ring-2 aria-[current=date]:inset-ring-accent aria-[current=date]:font-bold not-aria-pressed:data-[outside=true]:text-muted"
                        data-day={day}
                        data-outside={monthStart(day) !== month}
                        aria-label={dayWords(day, today).name}
                        aria-current={current}
                        pressed={day === chosen}
                        tabIndex={tabIndex}
                        onClick={choose}
                        onKeyDown={move}
                      >
                        {formatCount(Number(day.slice(-2)))}
                      </Button>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p id={keysId} className="sr-only">
        {COPY.keys}
      </p>
    </fieldset>
  );
}

export { DateCalendar };
