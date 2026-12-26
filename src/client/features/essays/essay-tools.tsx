import Link from "next/link";
import { useTranslations } from "next-intl";
import type { JSX } from "react";
import { buttonAppearance } from "@/client/base/button-appearance.ts";
import { mergeClasses } from "@/client/base/merge-classes.ts";
import { Heading } from "@/client/base/typography.tsx";
import { EssayGoalProgress } from "@/client/features/essays/essay-goal-progress.tsx";
import { essayExportPath } from "@/client/shared/features/essays/essay-path.ts";
import { longWeekdayOf } from "@/client/shared/utils/calendar-days.ts";
import { formatCount } from "@/client/shared/utils/count.ts";
import { signedWords } from "@/client/shared/utils/signed-words.ts";
import type { EssayAddress } from "@/domain/features/essays/essay-address.ts";
import type { EssayToolsView } from "@/domain/features/essays/essay-words.ts";

const DAY_CELL = "border-line-soft border-b px-2 py-1.5";

function EssayTools({
  address,
  view,
}: {
  readonly address: EssayAddress;
  readonly view: EssayToolsView;
}): JSX.Element {
  const t = useTranslations();
  const { count, days, paragraphCount, today, wordGoal } = view;
  return (
    <div className="grid min-w-0 gap-2">
      {wordGoal === null && (
        <p className="font-heading text-2xl font-semibold tabular-nums [&>span]:text-sm [&>span]:font-normal [&>span]:italic">
          {formatCount(count)} <span>{t("essay.wordUnit", { count })}</span>
        </p>
      )}
      {wordGoal !== null && (
        <section className="grid gap-2 border-b border-line-soft pb-2">
          <Heading size="part">{t("essay.goals")}</Heading>
          <EssayGoalProgress
            wordGoal={wordGoal}
            words={count}
            paragraphs={paragraphCount}
            className="grid-cols-1"
          />
        </section>
      )}
      <table aria-label={t("essay.dayTotals")}>
        <tbody>
          {days.toReversed().map(({ date, total }) => {
            let label = longWeekdayOf(date);
            if (date === today) {
              label = t("essay.today");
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
        {t("essay.export")}
      </Link>
    </div>
  );
}

export { EssayTools };
