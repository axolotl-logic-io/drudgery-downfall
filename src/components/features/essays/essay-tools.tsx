import Link from "next/link";
import type { JSX } from "react";
import { buttonAppearance } from "@/components/base/button-appearance.ts";
import { mergeClasses } from "@/components/base/merge-classes.ts";
import { Heading } from "@/components/base/typography.tsx";
import { EssayGoalProgress } from "@/components/features/essays/essay-goal-progress.tsx";
import { ESSAY_COPY } from "@/copy/features/essays/essay.ts";
import { signedWords } from "@/copy/shared/signed-words.ts";
import type { EssayAddress } from "@/domain/features/essays/essay-address.ts";
import type { EssayToolsView } from "@/domain/features/essays/essay-words.ts";
import { essayExportPath } from "@/util/features/essays/essay-path.ts";
import { longWeekdayOf } from "@/util/shared/calendar-days.ts";

const DAY_CELL = "border-line-soft border-b px-2 py-1.5";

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
        <p className="font-heading text-2xl font-semibold tabular-nums [&>span]:text-sm [&>span]:font-normal [&>span]:italic">
          {ESSAY_COPY.wordCount(count)}{" "}
          <span>{ESSAY_COPY.wordUnit(count)}</span>
        </p>
      )}
      {wordGoal !== null && (
        <section className="grid gap-2 border-b border-line-soft pb-2">
          <Heading size="part">{ESSAY_COPY.goals}</Heading>
          <EssayGoalProgress
            wordGoal={wordGoal}
            words={count}
            paragraphs={paragraphCount}
            className="grid-cols-1"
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
                  className={mergeClasses(DAY_CELL, "text-start font-normal")}
                  scope="row"
                >
                  <time dateTime={date}>{label}</time>
                </th>
                <td
                  className={mergeClasses(
                    DAY_CELL,
                    "text-end font-semibold tabular-nums",
                  )}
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
