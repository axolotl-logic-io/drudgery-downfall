"use client";

import { useTranslations } from "next-intl";
import { type JSX, useId } from "react";
import type { TimeZone } from "@/domain/features/accounts/time-zone.ts";
import type { Monster } from "@/domain/features/fights/monsters.ts";
import type { FighterId } from "@/domain/features/skirmishes/skirmish.ts";
import type { LocalDate } from "@/domain/shared/local-date.ts";
import { DEFAULT_TIME_ZONE } from "@/shared/constants/accounts.ts";
import type { BattleLogLine, SkirmishView } from "@/shared/features/skirmishes/skirmish-view.ts";
import { localDate } from "@/shared/local-date.ts";
import { EmptyText } from "@/web/base/form-message.tsx";
import { mergeClasses } from "@/web/base/merge-classes.ts";
import { useIsHydrated } from "@/web/base/use-hydrated.ts";
import { battleLogText } from "@/web/features/skirmishes/battle-log-text.ts";
import { dayName } from "@/web/shared/utils/calendar-days.ts";

const STREAM_LINES = 4;

/** The stream view says these endings in full above its log. A death stays, because it says whose. */
const ENDINGS_ABOVE_STREAM: ReadonlySet<BattleLogLine["kind"]> = new Set([
  "defeated",
  "idle",
  "host-fled",
]);

type LoggedSkirmish = Pick<SkirmishView, "log" | "monster" | "readAt">;

function logDay(moment: number, timeZone: TimeZone): LocalDate {
  return localDate(new Date(moment), timeZone);
}

/** Whether any line is from before today, so that its time alone wouldn't say when it happened. */
function isPastLog({ log, readAt }: LoggedSkirmish, timeZone: TimeZone): boolean {
  return log.some(({ at }) => logDay(at, timeZone) !== logDay(readAt, timeZone));
}

/** Two fighters can share a name and be attacked at the same time, so the text isn't enough. */
function lineKey(line: BattleLogLine): string {
  return JSON.stringify(line);
}

function LogLine({
  line,
  monster,
  own,
  clock,
  className,
}: {
  readonly line: BattleLogLine;
  readonly monster: Monster;
  readonly own?: FighterId | undefined;
  readonly clock: Intl.DateTimeFormat;
  readonly className?: string;
}): JSX.Element {
  const t = useTranslations();
  return (
    <li
      className={mergeClasses(
        "grid grid-cols-battle-log items-baseline gap-x-3 border-line-row py-1.5",
        className,
      )}
    >
      <time
        className="whitespace-nowrap text-muted tabular-nums"
        dateTime={new Date(line.at).toISOString()}
      >
        {clock.format(line.at)}
      </time>
      <span className="min-w-0 wrap-anywhere">{battleLogText({ t, monster, own }, line)}</span>
    </li>
  );
}

/**
 * Keeps the newest line in view at the bottom until the reader scrolls up. It names the days once
 * any line is from before today.
 */
function BattleLog({
  view,
  own,
  timeZone,
}: {
  readonly view: LoggedSkirmish;
  readonly own: FighterId | undefined;
  readonly timeZone: TimeZone;
}): JSX.Element {
  const t = useTranslations();
  const id = useId();
  const { log, monster } = view;
  if (log.length === 0) {
    return <EmptyText className="not-italic">{t("skirmish.log.empty")}</EmptyText>;
  }
  // react-doctor-disable-next-line react-doctor/js-hoist-intl -- React Compiler keeps it while the time zone stays the same
  const clock = new Intl.DateTimeFormat("en", { timeZone, hour: "numeric", minute: "numeric" });
  const isDated = isPastLog(view, timeZone);
  return (
    <div
      aria-label={t("skirmish.widgets.log.name")}
      className="flex max-h-battle-log flex-col-reverse overflow-y-auto"
      role="log"
      // biome-ignore lint/a11y/noNoninteractiveTabindex: a keyboard has to reach the log to scroll it
      tabIndex={0}
    >
      <div className="flex flex-col gap-4">
        {[...Map.groupBy(log, ({ at }) => logDay(at, timeZone))].map(([day, lines]) => (
          <div key={day}>
            {isDated && (
              <p
                className="sticky top-0 border-b border-line bg-muted-surface pb-1 font-semibold"
                id={`${id}${day}`}
              >
                <time dateTime={day}>{dayName(day)}</time>
              </p>
            )}
            <ol
              aria-labelledby={isDated ? `${id}${day}` : undefined}
              className="divide-y divide-line-row"
            >
              {lines.map((line) => (
                <LogLine
                  clock={clock}
                  key={lineKey(line)}
                  line={line}
                  monster={monster}
                  own={own}
                />
              ))}
            </ol>
          </div>
        ))}
      </div>
    </div>
  );
}

/**
 * Fills its place with as many of the last lines as fit in full. The rows go upwards, and the ones
 * that don't fit wrap into a column that is cut off.
 */
function StreamLog({ view }: { readonly view: LoggedSkirmish }): JSX.Element {
  const isHydrated = useIsHydrated();
  // The server can't know the time zone of whoever opens the stream view.
  const timeZone = isHydrated
    ? Intl.DateTimeFormat().resolvedOptions().timeZone
    : DEFAULT_TIME_ZONE;
  const { log, monster } = view;
  const shown = log.filter(({ kind }) => !ENDINGS_ABOVE_STREAM.has(kind)).slice(-STREAM_LINES);
  const isDated = isPastLog({ ...view, log: shown }, timeZone);
  // react-doctor-disable-next-line react-doctor/js-hoist-intl -- React Compiler keeps it while the time zone stays the same
  const clock = new Intl.DateTimeFormat("en", {
    timeZone,
    weekday: isDated ? "short" : undefined,
    hour: "numeric",
    minute: "numeric",
  });
  return (
    <ol
      className={mergeClasses(
        "flex min-h-0 flex-1 flex-col-reverse flex-wrap overflow-hidden text-stream-log",
        !isHydrated && "invisible",
      )}
      data-settling={isHydrated ? undefined : ""}
      reversed={true}
    >
      {shown.toReversed().map((line) => (
        <LogLine
          className={mergeClasses("w-full border-t", isDated && "grid-cols-battle-log-dated")}
          clock={clock}
          key={lineKey(line)}
          line={line}
          monster={monster}
        />
      ))}
    </ol>
  );
}

export { BattleLog, StreamLog };
