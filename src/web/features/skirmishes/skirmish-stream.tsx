"use client";

import { useTranslations } from "next-intl";
import type { JSX, ReactNode } from "react";
import type { SkirmishOutcome } from "@/domain/features/skirmishes/skirmish.ts";
import { skirmishPath } from "@/shared/features/skirmishes/skirmish-path.ts";
import { fightMode, type SkirmishView } from "@/shared/features/skirmishes/skirmish-view.ts";
import { mergeClasses } from "@/web/base/merge-classes.ts";
import { MonsterArt } from "@/web/features/fights/monster-art.tsx";
import { MONSTER_INK } from "@/web/features/fights/monster-art-classes.ts";
import { HealthMeter } from "@/web/features/health/health-meter.tsx";
import { INITIAL_LETTER_STYLE } from "@/web/features/site/initial-letter-classes.ts";
import { StreamLog } from "@/web/features/skirmishes/battle-log.tsx";
import { fightersInNeed } from "@/web/features/skirmishes/fighters-in-need.ts";
import { outcomeEnding } from "@/web/features/skirmishes/outcome-ending.ts";
import { useLiveSkirmish, useSkirmishRound } from "@/web/features/skirmishes/use-live-skirmish.ts";
import { formatRemaining } from "@/web/features/timer/countdown.ts";
import { useFullUrl } from "@/web/shared/use-full-url.ts";

const FIGHTERS_SHOWN = 4;

const PANEL_CLASSES = "border border-line bg-background/92 text-foreground";

function StreamSection({ children }: { readonly children: ReactNode }): JSX.Element {
  return <div className="border-t border-line-soft pt-6">{children}</div>;
}

function StreamTimer({ view }: { readonly view: SkirmishView }): JSX.Element {
  const t = useTranslations();
  const time = useSkirmishRound(view);
  const { monster } = view;
  const phase = time?.kind ?? "work";
  return (
    <div>
      <h2 className="font-heading text-stream-heading font-semibold text-primary">
        {t(`timer.phases.${phase}`)}
      </h2>
      <p
        aria-label={t("timer.remainingLabel")}
        className={mergeClasses(
          "min-h-lh font-display text-stream-timer tabular-nums",
          phase === "break" ? "text-health" : "text-experience",
        )}
        role="timer"
      >
        {time && formatRemaining(time.remainingMs)}
      </p>
      <p>
        {phase === "break"
          ? t("skirmish.stream.then", { monster: monster.name, attack: monster.attack })
          : t("skirmish.phaseGoal", {
              phase,
              monster: monster.name,
              attack: monster.attack,
            })}
      </p>
    </div>
  );
}

/** What happens next: the phase of a live fight, or the next midnight. */
function StreamNext({ view }: { readonly view: SkirmishView }): JSX.Element {
  const t = useTranslations();
  return fightMode(view) === "live" ? (
    <StreamTimer view={view} />
  ) : (
    <div>
      <h2 className="font-heading text-stream-heading font-semibold text-primary">
        {t("fights.modes.correspondence.name")}
      </h2>
      <p>{t("skirmish.midnightGoal", { monster: view.monster.name })}</p>
    </div>
  );
}

function FightersInNeed({ view }: { readonly view: SkirmishView }): JSX.Element | null {
  const t = useTranslations();
  const inNeed = fightersInNeed(view).slice(0, FIGHTERS_SHOWN);
  if (inNeed.length === 0) {
    return null;
  }
  return (
    <StreamSection>
      <h2 className="font-heading font-semibold text-primary">{t("skirmish.stream.needsHelp")}</h2>
      <ul>
        {inNeed.map(({ id, name, health }) => (
          <li className="flex justify-between gap-4" key={id}>
            <strong className="min-w-0 truncate font-semibold">{name}</strong>
            <span className={mergeClasses("shrink-0", health > 0 ? "text-health" : "text-muted")}>
              {health > 0 ? t("skirmish.healthLeft", { health }) : t("skirmish.dead")}
            </span>
          </li>
        ))}
      </ul>
    </StreamSection>
  );
}

function StreamInvite({
  view: { code, isOpen },
  host,
}: {
  readonly view: SkirmishView;
  readonly host: string;
}): JSX.Element {
  const t = useTranslations();
  const path = skirmishPath(code);
  const url = useFullUrl(path);
  return (
    <StreamSection>
      {isOpen ? (
        <>
          <p>{t("skirmish.stream.joinAt")}</p>
          <p className="min-h-lh text-stream-link font-bold wrap-anywhere text-experience">
            {url === "" ? `${host}${path}` : url.replace(/^https?:\/\//u, "")}
          </p>
        </>
      ) : (
        <p>{t("skirmish.stream.closed")}</p>
      )}
    </StreamSection>
  );
}

function StreamEnding({
  view,
  outcome,
}: {
  readonly view: SkirmishView;
  readonly outcome: SkirmishOutcome;
}): JSX.Element {
  const { heading, text } = outcomeEnding(useTranslations(), outcome, view);
  return (
    <div>
      <h2 className="font-heading text-stream-link font-semibold text-primary">{heading}</h2>
      <p>{text}</p>
    </div>
  );
}

/** Fills the screen with a skirmish for a live stream, without anyone's tasks, gold, or potions. */
function SkirmishStream({
  initial,
  host,
}: {
  readonly initial: SkirmishView;
  /** The site's own host, as the request named it. */
  readonly host: string;
}): JSX.Element {
  const t = useTranslations();
  const view = useLiveSkirmish(initial);
  const { monster, round, fighters, hitPointsLeft, outcome } = view;
  return (
    <div
      className={mergeClasses(
        "skirmish-stream fixed inset-0 grid grid-cols-stream gap-14 p-14 text-stream-body",
        MONSTER_INK,
      )}
    >
      <div className="flex min-h-0 min-w-0 flex-col gap-8">
        <div>
          <h1 className={mergeClasses("font-display text-stream-title", INITIAL_LETTER_STYLE)}>
            {monster.name}
          </h1>
          <p className="text-stream-heading">
            {round === undefined
              ? t("skirmish.stream.fighters", { count: fighters.length })
              : t("skirmish.stream.standing", { round, count: fighters.length })}
          </p>
        </div>
        <div className="min-h-0 flex-1">
          <MonsterArt monster={monster} />
        </div>
        <div className={mergeClasses("flex flex-col gap-3 p-7", PANEL_CLASSES)}>
          <p className="text-stream-heading">
            {t.rich("skirmish.stream.hitPoints", {
              left: hitPointsLeft,
              total: monster.hitPoints,
              strong: (chunks) => <strong className="text-health">{chunks}</strong>,
            })}
          </p>
          <HealthMeter
            aria-label={t("fights.meter", { monster: monster.name })}
            max={monster.hitPoints}
            min={0}
            value={hitPointsLeft}
          />
        </div>
      </div>
      <div
        className={mergeClasses("flex min-h-0 flex-col gap-7 overflow-hidden p-9.5", PANEL_CLASSES)}
      >
        {outcome === undefined ? (
          <>
            <StreamNext view={view} />
            <FightersInNeed view={view} />
          </>
        ) : (
          <StreamEnding outcome={outcome} view={view} />
        )}
        <StreamLog view={view} />
        {outcome === undefined && <StreamInvite host={host} view={view} />}
      </div>
    </div>
  );
}

export { SkirmishStream };
