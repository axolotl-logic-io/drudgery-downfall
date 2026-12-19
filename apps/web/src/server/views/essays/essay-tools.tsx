import Link from "next/link";
import type { JSX } from "react";
import type { EssayAddress } from "@/shared/contracts/essays/essay-address.ts";
import {
  type EssayToolsView,
  signedWords,
} from "@/shared/domain/essays/essay-words.ts";
import { ESSAY_COPY } from "@/shared/presentation/copy/essay.ts";
import { longWeekdayOf } from "@/shared/presentation/dates/calendar-days.ts";
import { EssayGoalProgress } from "@/shared/presentation/essays/essay-goal-progress.tsx";
import { essayExportPath } from "@/shared/presentation/essays/paragraph.ts";
import { buttonAppearance } from "@/shared/presentation/ui/button-appearance.ts";

const DAY_CELL = "border-line/50 border-b px-2 py-1.5";

function EssayTools({
  address,
  view,
}: {
  readonly address: EssayAddress;
  readonly view: EssayToolsView;
}): JSX.Element {
  const { count, days, paragraphCount, today, wordGoal } = view;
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
      <table aria-label={ESSAY_COPY.dayTotals}>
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
                <th
                  className={`${DAY_CELL} text-start font-normal`}
                  scope="row"
                >
                  <time dateTime={date}>{label}</time>
                </th>
                <td
                  className={`${DAY_CELL} text-end font-semibold tabular-nums`}
                >
                  {signedWords(total)}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <Link
        href={essayExportPath(address)}
        {...buttonAppearance({
          variant: "secondary",
          className: "mt-2 w-full justify-center",
        })}
      >
        {ESSAY_COPY.export}
      </Link>
    </div>
  );
}

export { EssayTools };
