"use client";

import { useTranslations } from "next-intl";
import type { ComponentProps, JSX } from "react";
import type { FighterId } from "@/domain/features/skirmishes/skirmish.ts";
import type { SkirmishView } from "@/shared/features/skirmishes/skirmish-view.ts";
import { EmptyText } from "@/web/base/form-message.tsx";
import { mergeClasses } from "@/web/base/merge-classes.ts";
import { battleLogText } from "@/web/features/skirmishes/battle-log-text.ts";

type LoggedSkirmish = Pick<SkirmishView, "log" | "monster">;

function BattleLogLines({
  view: { log, monster },
  own,
  className,
  ...props
}: ComponentProps<"ol"> & {
  readonly view: LoggedSkirmish;
  readonly own?: FighterId | undefined;
}): JSX.Element {
  const t = useTranslations();
  return (
    <ol {...props} className={mergeClasses("flex flex-col font-timer-phase text-muted", className)}>
      {log.map((line) => {
        const text = battleLogText({ t, monster, own }, line);
        return (
          <li className="wrap-anywhere" key={`${line.at} ${text}`}>
            {text}
          </li>
        );
      })}
    </ol>
  );
}

/** Keeps the newest line in view at the bottom until the reader scrolls up. */
function BattleLog({
  view,
  own,
}: {
  readonly view: LoggedSkirmish;
  readonly own: FighterId | undefined;
}): JSX.Element {
  const t = useTranslations();
  if (view.log.length === 0) {
    return <EmptyText>{t("skirmish.log.empty")}</EmptyText>;
  }
  return (
    <div
      aria-label={t("skirmish.widgets.log.name")}
      className="flex max-h-battle-log flex-col-reverse overflow-y-auto"
      role="log"
      // biome-ignore lint/a11y/noNoninteractiveTabindex: a keyboard has to reach the log to scroll it
      tabIndex={0}
    >
      <BattleLogLines className="gap-3 text-grimoire-title" own={own} view={view} />
    </div>
  );
}

export { BattleLog, BattleLogLines };
