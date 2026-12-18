import Link from "next/link";
import { type JSX, useId } from "react";
import { ComingDateAdd } from "@/client/features/passages/spell-composer.tsx";
import type {
  ComingDate,
  PropheciesPassages,
} from "@/shared/contracts/passages/dates.ts";
import { DATES_COPY } from "@/shared/presentation/copy/dates.ts";
import { DateLeaf } from "@/shared/presentation/dates/date-leaf.tsx";
import { dayWords } from "@/shared/presentation/dates/date-words.ts";
import { grimoirePath } from "@/shared/presentation/grimoires/grimoire-path.ts";
import { Card } from "@/shared/presentation/ui/card.tsx";
import { Heading } from "@/shared/presentation/ui/typography.tsx";

const COPY: typeof DATES_COPY.home = DATES_COPY.home;

// One date on Home: its leaf, its text and, under the text, how far off it
// is and its quest's name, which links to the quest. A date on today is
// washed and its text bold.
function ComingDateRow({ date }: { readonly date: ComingDate }): JSX.Element {
  const words = dayWords(date.day, date.today);
  return (
    <li
      className="group/date flex min-w-0 items-center gap-3 rounded-control border-line/40 border-t p-1.5 first:border-t-0 data-[today=true]:bg-accent/14"
      data-today={words.today}
      aria-label={COPY.row(date.text, words.name, date.quest.name)}
    >
      <DateLeaf words={words} label={words.name} />
      <span className="grid min-w-0 flex-1">
        <span className="wrap-anywhere group-data-[today=true]/date:font-bold">
          {date.text}
        </span>
        <span className="block text-muted text-xs">
          <span>{COPY.before(words.countdown)}</span>
          <Link
            className="wrap-anywhere text-muted underline underline-offset-2 hover:text-foreground"
            href={grimoirePath(date.quest.id)}
          >
            {date.quest.name}
          </Link>
        </span>
      </span>
    </li>
  );
}

// Home's Coming Up (use-cases/home.md, use_case_home_prophecies): every date of
// today or later in the Active quests open to the user, in one timeline in
// day order, or how to make a Dates list when there is none; then the row
// that adds a date to one of their Dates lists.
function ComingUp({
  dates,
  passages,
}: {
  readonly dates: readonly ComingDate[];
  readonly passages: PropheciesPassages;
}): JSX.Element {
  const headingId = useId();
  let body = <p className="text-muted text-sm">{COPY.empty}</p>;
  if (dates.length > 0) {
    body = (
      <ul className="grid" aria-labelledby={headingId}>
        {dates.map((date) => (
          <ComingDateRow key={date.id} date={date} />
        ))}
      </ul>
    );
  }
  return (
    <Card aria-labelledby={headingId}>
      <Heading id={headingId}>{COPY.heading}</Heading>
      {body}
      <ComingDateAdd dates={dates} passages={passages} />
    </Card>
  );
}

export { ComingUp };
