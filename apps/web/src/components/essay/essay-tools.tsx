import Link from "next/link";
import type { JSX } from "react";
import { longWeekdayOf } from "@/components/calendar-days.ts";
import { Button } from "@/components/ui/button.tsx";
import type { EssayAddress } from "@/essays/essay-store.ts";
import { type EssayToolsView, signedWords } from "@/essays/essay-words.ts";
import { essayExportPath } from "@/essays/paragraph.ts";
import { ESSAY_COPY } from "@/ui/copy/essay.ts";
import { EssayGoalProgress } from "./essay-goal-progress.tsx";

function EssayTools({
  address,
  view,
}: {
  readonly address: EssayAddress;
  readonly view: EssayToolsView;
}): JSX.Element {
  const { count, days, paragraphCount, today, wordGoal, wordsToExperience } =
    view;
  return (
    <div className="grid min-w-0 gap-2">
      {wordGoal === null && (
        <p className="font-heading font-semibold text-2xl tabular-nums [&>span]:font-normal [&>span]:text-sm [&>span]:italic">
          {ESSAY_COPY.wordCount(count)}{" "}
          <span>{ESSAY_COPY.wordUnit(count)}</span>
        </p>
      )}
      {wordGoal !== null && (
        <section className="grid gap-2 border-line/50 border-b pb-2">
          <h2 className="font-heading font-semibold">{ESSAY_COPY.goals}</h2>
          <EssayGoalProgress
            wordGoal={wordGoal}
            words={count}
            paragraphs={paragraphCount}
            stacked={true}
          />
        </section>
      )}
      <p className="text-muted">
        {ESSAY_COPY.writingProgress(
          signedWords(days.at(-1)?.total ?? 0),
          wordsToExperience,
        )}
      </p>
      <table
        className="[&_td]:border-line/50 [&_td]:border-b [&_td]:px-2 [&_td]:py-1.5 [&_th]:border-line/50 [&_th]:border-b [&_th]:px-2 [&_th]:py-1.5"
        aria-label={ESSAY_COPY.dayTotals}
      >
        <tbody>
          {days.toReversed().map(({ date, total }) => {
            let label = longWeekdayOf(date);
            if (date === today) {
              label = ESSAY_COPY.today;
            }
            return (
              <tr
                className="data-[current=true]:bg-period-current"
                key={date}
                data-current={date === today}
              >
                <th className="text-start font-normal" scope="row">
                  <time dateTime={date}>{label}</time>
                </th>
                <td className="text-end font-semibold tabular-nums">
                  {signedWords(total)}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <Button
        asChild={true}
        className="mt-2 w-full justify-center"
        variant="secondary"
      >
        <Link href={essayExportPath(address)}>{ESSAY_COPY.export}</Link>
      </Button>
    </div>
  );
}

export { EssayTools };
