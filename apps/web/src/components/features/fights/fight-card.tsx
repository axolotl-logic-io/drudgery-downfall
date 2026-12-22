"use client";

import Link from "next/link";
import { type JSX, type ReactNode, useCallback, useId, useRef } from "react";
import { FightBlockers } from "@/components/features/fights/fight-blockers.tsx";
import {
  FIGHT_HEADING_CLASSES,
  FIGHT_LABEL_CLASSES,
  FIGHT_PORTRAIT_STRETCH_CLASSES,
  FIGHT_STAT_SHEET_CLASSES,
  MONSTER_NAME_CLASSES,
} from "@/components/features/fights/fight-classes.ts";
import type { FightView } from "@/components/features/fights/fight-view.ts";
import { HealthChange } from "@/components/features/fights/health-change.tsx";
import { MonsterArt } from "@/components/features/fights/monster-art.tsx";
import { MONSTER_INK } from "@/components/features/fights/monster-art-classes.ts";
import { MonsterAttackStat } from "@/components/features/fights/monster-details.tsx";
import { HealthMeter } from "@/components/features/health/health-meter.tsx";
import {
  VitalLabel,
  VitalRows,
  VitalValue,
} from "@/components/features/health/vital-rows.tsx";
import { Button } from "@/components/ui/button.tsx";
import { buttonAppearance } from "@/components/ui/button-appearance.ts";
import { Icon } from "@/components/ui/icon.tsx";
import { mergeClasses } from "@/components/ui/merge-classes.ts";
import { NoticeSlot } from "@/components/ui/notice-slot.tsx";
import { formatAmount } from "@/copy/count.ts";
import { FIGHTS_COPY } from "@/copy/fights.ts";
import type { FightInProgress } from "@/domain/fights/fight.ts";
import type { Monster } from "@/domain/fights/monsters.ts";
import type { FightResult } from "@/domain/health/health.ts";
import { useFlee } from "@/hooks/use-flee.ts";

const PLAIN_PORTRAIT =
  "aspect-square rounded-box border border-line bg-background";
const FIGHT_LINE = "area-fight-line font-heading text-muted text-sm italic";

function FightStatSheet({
  monster,
}: {
  readonly monster: Monster;
}): JSX.Element {
  return (
    <dl
      className={mergeClasses(
        "mt-2 area-fight-stats",
        FIGHT_STAT_SHEET_CLASSES,
      )}
    >
      <div>
        <dt>{FIGHTS_COPY.weakAgainstLabel}</dt>
        <dd>{FIGHTS_COPY.weakness(monster)}</dd>
      </div>
      <MonsterAttackStat monster={monster} />
    </dl>
  );
}

function ResultEffects({
  result: { experience, health },
}: {
  readonly result: FightResult;
}): JSX.Element | null {
  if (experience <= 0 && health >= 0) {
    return null;
  }
  return (
    <ul
      aria-label={FIGHTS_COPY.effects}
      className="flex flex-wrap gap-x-3 text-sm area-fight-progress"
    >
      {experience > 0 && (
        <HealthChange as="li" kind="experience">
          {FIGHTS_COPY.experienceGained(experience)}
        </HealthChange>
      )}
      {health < 0 && (
        <HealthChange as="li" kind="damage">
          {FIGHTS_COPY.healthLost(-health)}
        </HealthChange>
      )}
    </ul>
  );
}

// The monster's hit points, as a labelled meter.
function FightHitPoints({
  monster,
  hitPointsLeft,
}: Pick<FightInProgress, "monster" | "hitPointsLeft">): JSX.Element {
  return (
    <VitalRows compact={true}>
      <VitalLabel compact={true}>
        <Icon name="heart" tone="health" />
        {FIGHTS_COPY.hitPointsLabel}
      </VitalLabel>
      <HealthMeter
        aria-label={FIGHTS_COPY.meter(monster)}
        max={monster.hitPoints}
        min={0}
        value={hitPointsLeft}
      />
      <VitalValue>
        <strong className="text-health">{formatAmount(hitPointsLeft)}</strong>{" "}
        <span className="text-muted">
          {FIGHTS_COPY.outOf(monster.hitPoints)}
        </span>
      </VitalValue>
    </VitalRows>
  );
}

// The monster's drawing. Beside a stat sheet it stands as a trading card,
// with Flee beneath it while the user can flee. A stretched portrait keeps
// its width and takes its card's height, as on the Badlands.
function FightPortrait({
  monster,
  showStatSheet,
  result,
  canFlee,
  busy,
  flee,
  stretch = false,
}: {
  readonly monster: Monster | undefined;
  readonly showStatSheet: boolean;
  readonly result: boolean;
  readonly canFlee: boolean;
  readonly busy: boolean;
  readonly flee: () => void;
  readonly stretch?: boolean;
}): JSX.Element | null {
  if (monster === undefined) {
    return null;
  }
  let figureLayout = "area-fight-portrait w-fight-portrait";
  let portraitStyle = PLAIN_PORTRAIT;
  let ink = "text-foreground";
  if (showStatSheet) {
    figureLayout =
      "aspect-trading-card h-full max-h-fight-illustration-max-height min-w-fight-illustration";
    portraitStyle = "min-h-0 flex-1";
    ink = MONSTER_INK;
    if (stretch === true) {
      figureLayout = FIGHT_PORTRAIT_STRETCH_CLASSES;
    }
  } else if (result) {
    figureLayout = "area-fight-portrait w-fight-portrait max-w-18";
    ink = "text-muted";
  }
  return (
    <div className={mergeClasses("flex flex-col", figureLayout)}>
      <div
        className={mergeClasses(
          "relative w-full p-2.5 has-[+button]:rounded-t-action has-[+button]:rounded-b-none has-[+button]:border-(length:--action-line-width) has-[+button]:border-line",
          portraitStyle,
          ink,
        )}
        data-testid="fight-portrait"
      >
        <MonsterArt monster={monster} />
      </div>
      {canFlee === true && (
        <Button
          attached={true}
          disabled={busy}
          onClick={flee}
          variant="secondary"
        >
          {FIGHTS_COPY.flee}
        </Button>
      )}
    </div>
  );
}

function FightOutcome({
  result,
}: {
  readonly result: FightResult;
}): JSX.Element {
  return (
    <>
      <p className="self-start justify-self-end rounded-full border border-current px-2.5 py-0.5 font-heading text-sm font-semibold text-muted area-fight-action group-data-[outcome=defeated]/fight:text-health group-data-[outcome=slaying]/fight:text-experience">
        {FIGHTS_COPY.outcome[result.outcome]}
      </p>
      <p className={FIGHT_LINE}>
        {FIGHTS_COPY.result(result.outcome, result.monster.name)}
      </p>
      <ResultEffects result={result} />
    </>
  );
}

function FightProgress({
  fight,
}: {
  readonly fight: FightInProgress;
}): JSX.Element {
  return (
    <>
      <div className="area-fight-progress in-data-[stat-sheet=true]:mt-2">
        <FightHitPoints
          hitPointsLeft={fight.hitPointsLeft}
          monster={fight.monster}
        />
      </div>
      <FightStatSheet monster={fight.monster} />
    </>
  );
}

function FightCardLayout({
  headingId,
  showStatSheet,
  outcome,
  active,
  figure,
  identity,
  children,
}: {
  readonly headingId: string;
  readonly showStatSheet: boolean;
  readonly outcome: FightResult["outcome"] | undefined;
  readonly active: boolean;
  readonly figure: JSX.Element;
  readonly identity: JSX.Element;
  readonly children: ReactNode;
}): JSX.Element {
  let Surface: "div" | "section" = "div";
  let layout = "";
  let details = "min-w-0 has-[>[data-outcome]]:py-2";
  let summary =
    "group/fight data-[active=true]:mb-2.5 data-[active=true]:grid data-[active=true]:grid-fight-summary data-[active=true]:items-center data-[active=true]:gap-x-3 data-[active=true]:gap-y-1.5 @max-fight-summary:data-[active=true]:grid-fight-narrow";
  if (showStatSheet) {
    layout = "grid grid-cols-row-leading";
    details = "min-w-0 p-3.5 has-[>[data-outcome]]:py-2";
    summary = "group/fight grid grid-fight-sheet items-center gap-x-3";
  }
  if (active) {
    Surface = "section";
  }
  let labelledBy: string | undefined;
  if (Surface === "section") {
    labelledBy = headingId;
  }
  return (
    <Surface
      aria-labelledby={labelledBy}
      className={mergeClasses(
        "@container min-w-0",
        showStatSheet && "overflow-hidden",
      )}
      data-stat-sheet={showStatSheet}
    >
      <NoticeSlot>
        <div className={layout}>
          {showStatSheet === true && figure}
          <div className={details}>
            <div
              className={summary}
              data-active={active}
              data-outcome={outcome}
            >
              {!showStatSheet && figure}
              {identity}
            </div>
            {children}
          </div>
        </div>
      </NoticeSlot>
    </Surface>
  );
}

interface FightCardProps {
  readonly view: Pick<FightView, "fight" | "result" | "blockers">;
}

function FightCardContents({
  view: { fight, result, blockers },
}: FightCardProps): JSX.Element {
  const headingId = useId();
  const headingRef = useRef<HTMLHeadingElement>(null);
  const focusHeading = useCallback((): void => {
    headingRef.current?.focus({ preventScroll: true });
  }, []);
  const { busy, flee } = useFlee(fight, focusHeading);
  let shown: FightResult | undefined;
  let label: string = FIGHTS_COPY.heading;
  let headingClass: string = FIGHT_HEADING_CLASSES;
  if (fight === undefined) {
    shown = result;
    label = FIGHTS_COPY.resultHeading;
    headingClass = MONSTER_NAME_CLASSES;
  }
  const monster = fight?.monster ?? shown?.monster;
  return (
    <FightCardLayout
      headingId={headingId}
      showStatSheet={fight !== undefined}
      outcome={shown?.outcome}
      active={monster !== undefined}
      figure={
        <FightPortrait
          monster={monster}
          showStatSheet={fight !== undefined}
          result={shown !== undefined}
          canFlee={fight !== undefined}
          busy={busy}
          flee={flee}
        />
      }
      identity={
        <>
          <div className="area-fight-identity">
            {monster === undefined && (
              <>
                <h4
                  className="sr-only"
                  id={headingId}
                  ref={headingRef}
                  tabIndex={-1}
                >
                  {FIGHTS_COPY.heading}
                </h4>
                {blockers.length === 0 && (
                  <p className="mt-1 mb-2.5 text-sm text-muted">
                    {FIGHTS_COPY.noMonster}
                  </p>
                )}
              </>
            )}
            {monster !== undefined && (
              <>
                <h4
                  className={headingClass}
                  id={headingId}
                  ref={headingRef}
                  tabIndex={-1}
                >
                  {monster.name}
                </h4>
                <p className={FIGHT_LABEL_CLASSES}>{label}</p>
              </>
            )}
          </div>
          {shown !== undefined && <FightOutcome result={shown} />}
          {fight !== undefined && <FightProgress fight={fight} />}
        </>
      }
    >
      {fight === undefined && blockers.length > 0 && (
        <FightBlockers blockers={blockers} className="mb-2.5" />
      )}
      {fight === undefined && blockers.length === 0 && (
        <Link
          href="/badlands"
          {...buttonAppearance({
            className: "self-start text-sm",
            variant: "secondary",
          })}
        >
          {FIGHTS_COPY.choose} <Icon name="arrow-right" />
        </Link>
      )}
    </FightCardLayout>
  );
}

function FightCard(props: FightCardProps): JSX.Element {
  const { fight, result } = props.view;
  return <FightCardContents key={fight?.id ?? result?.fightId} {...props} />;
}

export { FightCard, FightHitPoints, FightPortrait };
