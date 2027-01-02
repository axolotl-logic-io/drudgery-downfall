"use client";

import { useTranslations } from "next-intl";
import { type JSX, type ReactNode, useId } from "react";
import type { TimeZone } from "@/domain/features/accounts/time-zone.ts";
import type { Monster } from "@/domain/features/fights/monsters.ts";
import type { FighterId } from "@/domain/features/skirmishes/skirmish.ts";
import type { LocalDate } from "@/domain/shared/local-date.ts";
import type { Translate } from "@/i18n/translate.ts";
import { roundOfLine } from "@/rules/features/skirmishes/battle-log.ts";
import { DEFAULT_TIME_ZONE } from "@/shared/constants/accounts.ts";
import type { BattleLogLine, SkirmishView } from "@/shared/features/skirmishes/skirmish-view.ts";
import { localDate } from "@/shared/local-date.ts";
import { mergeClasses } from "@/web/base/merge-classes.ts";
import { Heading } from "@/web/base/typography.tsx";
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

interface LogPart {
  readonly key: string;
  readonly heading: ReactNode;
  readonly lines: readonly BattleLogLine[];
}

/** The rounds of a live fight, or the days of a correspondence fight, newest first. */
function logParts(
  t: Translate,
  { log, schedule, round: last }: Pick<SkirmishView, "log" | "schedule" | "round">,
  timeZone: TimeZone,
): readonly LogPart[] {
  const newestFirst = log.toReversed();
  if (schedule !== undefined) {
    const rounds = Map.groupBy(newestFirst, (line) => roundOfLine(line, schedule, last));
    return [...rounds].map(([round, lines]) => ({
      key: String(round),
      heading: t("skirmish.log.round", { round }),
      lines,
    }));
  }
  const days = Map.groupBy(newestFirst, ({ at }) => logDay(at, timeZone));
  return [...days].map(([day, lines]) => ({
    key: day,
    heading: <time dateTime={day}>{dayName(day)}</time>,
    lines,
  }));
}

/** What has happened in the fight, newest first, under a heading for each round or day. */
function BattleLog({
  view,
  own,
  timeZone,
}: {
  readonly view: Pick<SkirmishView, "log" | "monster" | "schedule" | "round">;
  readonly own: FighterId | undefined;
  readonly timeZone: TimeZone;
}): JSX.Element {
  const t = useTranslations();
  const id = useId();
  // react-doctor-disable-next-line react-doctor/js-hoist-intl -- React Compiler keeps it while the time zone stays the same
  const clock = new Intl.DateTimeFormat("en", { timeZone, hour: "numeric", minute: "numeric" });
  return (
    <section aria-labelledby={id} className="min-w-0">
      <Heading className="mb-5 text-primary" id={id}>
        {t("skirmish.log.heading")}
      </Heading>
      {/* A screen reader reads out only what is new in it. It is here before the first line is. */}
      <div aria-labelledby={id} className="flex flex-col gap-3" role="log">
        {view.log.length === 0 && <p className="text-muted">{t("skirmish.log.empty")}</p>}
        {logParts(t, view, timeZone).map(({ key, heading, lines }) => (
          <div key={key}>
            <Heading as="h3" className="mb-1 text-muted" id={`${id}${key}`} size="group">
              {heading}
            </Heading>
            <ol aria-labelledby={`${id}${key}`}>
              {lines.map((line) => (
                <LogLine
                  className="border-t leading-snug"
                  clock={clock}
                  key={lineKey(line)}
                  line={line}
                  monster={view.monster}
                  own={own}
                />
              ))}
            </ol>
          </div>
        ))}
      </div>
    </section>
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
