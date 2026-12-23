"use client";

import { type JSX, useRef, useState } from "react";
import { Button } from "@/components/base/button.tsx";
import { mergeClasses } from "@/components/base/merge-classes.ts";
import { Stack } from "@/components/base/stack.tsx";
import {
  formatTally,
  plainAmount,
} from "@/components/features/tallies/amount.ts";
import { tallyDays } from "@/components/features/tallies/tally.ts";
import { TallyAmountForm } from "@/components/features/tallies/tally-amount-form.tsx";
import { TALLY_DAYS } from "@/constants/features/tallies/tallies.ts";
import { TALLIES_COPY } from "@/copy/features/tallies/tallies.ts";
import type { Tally, TallyChanges } from "@/domain/features/tallies/tally.ts";
import type { LocalDate } from "@/domain/shared/local-date.ts";
import { useNextFocus } from "@/hooks/shared/use-next-focus.ts";
import { dayOfMonth, weekdayOf } from "@/util/shared/calendar-days.ts";

// How many heights a day's bar can have, past none.
const BAR_LEVELS = 8;
const BAR_HEIGHTS = [
  "h-0",
  "h-1/8",
  "h-1/4",
  "h-3/8",
  "h-1/2",
  "h-5/8",
  "h-3/4",
  "h-7/8",
  "h-full",
];

// What each amount form says. Each is named for the change that it makes.
const AMOUNT_FORMS: Readonly<
  Record<
    keyof TallyChanges,
    { readonly label: (tally: string) => string; readonly submit: string }
  >
> = {
  increment: { label: TALLIES_COPY.incrementBy, submit: TALLIES_COPY.add },
  setToday: { label: TALLIES_COPY.todayTotal, submit: TALLIES_COPY.save },
};

// A day's bar height, from 0 to BAR_LEVELS, by its total's size against
// the largest of the days shown.
function barLevel(total: string, largest: number): number {
  const size = Math.abs(Number(total));
  if (size === 0 || largest === 0) {
    return 0;
  }
  return Math.max(1, Math.round((size / largest) * BAR_LEVELS));
}

function signOf(total: string): "negative" | "positive" {
  if (Number(total) < 0) {
    return "negative";
  }
  return "positive";
}

// A tally's counter card: today's total, a bar for each of its last seven
// days, its total over every day, Increment, which adds to today's total,
// and Edit today, which sets it.
function TallyCard({
  tally,
  today,
  changes,
  busy,
}: {
  readonly tally: Tally;
  readonly today: LocalDate;
  readonly changes: TallyChanges;
  readonly busy: boolean;
}): JSX.Element {
  // The form open, with the amount a refused save left in it.
  const [open, setOpen] = useState<
    { readonly form: keyof TallyChanges; readonly amount?: string } | undefined
  >();
  const incrementRef = useRef<HTMLButtonElement>(null);
  const editRef = useRef<HTMLButtonElement>(null);
  // The buttons are disabled until a save is answered.
  const focusNext = useNextFocus(!busy);
  function increment(): void {
    setOpen({ form: "increment" });
  }
  function edit(): void {
    setOpen({ form: "setToday" });
  }
  const form = open?.form;
  // The button that opened the form takes focus back, unless the user has
  // moved it since.
  function close(): void {
    const opener = form === "setToday" ? editRef : incrementRef;
    focusNext(() => {
      if (document.activeElement !== document.body) {
        return null;
      }
      return opener.current;
    });
    setOpen(undefined);
  }
  function save(amount: string): void {
    if (form !== undefined) {
      changes[form](amount, () => {
        setOpen({ form, amount });
      });
    }
  }
  const days = tallyDays(tally, today, TALLY_DAYS);
  const todayTotal = days.at(-1)?.total ?? "0";
  const largest = Math.max(...days.map(({ total }) => Math.abs(Number(total))));
  let controls = (
    <span className="flex flex-wrap gap-2">
      <Button
        ref={incrementRef}
        variant="secondary"
        aria-label={TALLIES_COPY.incrementOne(tally.text)}
        onClick={increment}
        disabled={busy}
      >
        {TALLIES_COPY.increment}
      </Button>
      <Button
        ref={editRef}
        variant="link"
        aria-label={TALLIES_COPY.editTodayOf(tally.text)}
        onClick={edit}
        disabled={busy}
      >
        {TALLIES_COPY.editToday}
      </Button>
    </span>
  );
  if (open !== undefined) {
    const { label, submit } = AMOUNT_FORMS[open.form];
    const initial = open.form === "setToday" ? plainAmount(todayTotal) : "";
    controls = (
      <TallyAmountForm
        label={label(tally.text)}
        submit={submit}
        initial={open.amount ?? initial}
        disabled={busy}
        onSave={save}
        onClose={close}
      />
    );
  }
  return (
    <Stack gap={3}>
      <span className="flex flex-wrap items-baseline gap-2">
        <span className="text-3xl leading-none font-semibold wrap-anywhere tabular-nums">
          {formatTally(todayTotal)}
        </span>
        <span className="text-xs text-muted">{TALLIES_COPY.today}</span>
      </span>
      <ol
        className="m-0 flex h-12 list-none items-end gap-1 p-0"
        aria-label={TALLIES_COPY.recentDays}
      >
        {days.map(({ date, total }) => (
          <li
            key={date}
            className="group/day flex h-full flex-1 flex-col justify-end"
            data-today={date === today}
          >
            <span
              className={mergeClasses(
                "block min-h-0.5 rounded-t-bar bg-line/30 group-data-[today=true]/day:outline-2 group-data-[today=true]/day:outline-offset-1 group-data-[today=true]/day:outline-primary data-[sign=negative]:bg-danger not-data-zero:data-[sign=positive]:bg-primary",
                BAR_HEIGHTS[barLevel(total, largest)] ?? "h-0",
              )}
              data-zero={Number(total) === 0 || undefined}
              data-sign={signOf(total)}
              aria-hidden="true"
            />
            <span className="sr-only">
              {TALLIES_COPY.day(
                weekdayOf(date),
                dayOfMonth(date),
                formatTally(total),
              )}
            </span>
          </li>
        ))}
      </ol>
      <span className="flex items-baseline justify-between gap-2 border-t border-line-row pt-2 tabular-nums">
        <span className="text-xs text-muted">{TALLIES_COPY.total}</span>
        <strong>{formatTally(tally.sum)}</strong>
      </span>
      {controls}
    </Stack>
  );
}

function CompactTally({
  tally,
  today,
  changes,
  busy,
}: {
  readonly tally: Tally;
  readonly today: LocalDate;
  readonly changes: TallyChanges;
  readonly busy: boolean;
}): JSX.Element {
  function increment(): void {
    changes.increment("1", () => {
      // A refused increment rolls back the total and reports the problem.
    });
  }
  const total = tallyDays(tally, today, 1).at(-1)?.total ?? "0";
  return (
    <span className="flex shrink-0 items-center gap-2 text-xs text-muted">
      {TALLIES_COPY.todayAmount(formatTally(total))}
      <Button
        variant="icon"
        icon="plus"
        label={TALLIES_COPY.incrementOne(tally.text)}
        onClick={increment}
        disabled={busy}
      />
    </span>
  );
}

export { CompactTally, TallyCard };
