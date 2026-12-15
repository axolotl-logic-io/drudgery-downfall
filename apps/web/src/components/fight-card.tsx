"use client";

import { ArrowRight, Feather } from "lucide-react";
import Link from "next/link";
import {
  type JSX,
  type ReactNode,
  type RefObject,
  useCallback,
  useId,
  useLayoutEffect,
  useRef,
} from "react";
import { changeFightAction } from "@/actions/fights/fight-actions.ts";
import { FightBlockers } from "@/components/fight-blockers.tsx";
import { MONSTER_NAME_CLASSES } from "@/components/fight-classes.ts";
import { MonsterArt } from "@/components/monster-art.tsx";
import { MONSTER_INK } from "@/components/monster-art-classes.ts";
import { MonsterAttackStat } from "@/components/monster-details.tsx";
import { Button } from "@/components/ui/button.tsx";
import { Card } from "@/components/ui/card.tsx";
import { HealthChange } from "@/components/ui/health-change.tsx";
import { HealthMeter } from "@/components/ui/health-meter.tsx";
import { Icon } from "@/components/ui/icon.tsx";
import { NoticeSlot } from "@/components/ui/notice-slot.tsx";
import { useNotification } from "@/components/ui/use-notification.ts";
import {
  VitalLabel,
  VitalRows,
  VitalValue,
} from "@/components/ui/vital-rows.tsx";
import { useGrimoireAction } from "@/components/use-grimoire-action.ts";
import type { FightInProgress } from "@/fights/fight.ts";
import type { FightView } from "@/fights/fight-view.ts";
import type { Monster } from "@/fights/monsters.ts";
import type { FightResult } from "@/health/health.ts";
import { formatAmount } from "@/ui/copy/count.ts";
import { FIGHTS_COPY } from "@/ui/copy/fights.ts";
import { PASSAGES_COPY } from "@/ui/copy/passages.ts";

const FIGHT_LABEL =
  "mb-0.5 font-body text-muted text-xs uppercase tracking-wider";
const FIGHT_LINE = "area-fight-line font-heading text-muted text-sm italic";

function FightStatSheet({
  monster,
}: {
  readonly monster: Monster;
}): JSX.Element {
  return (
    <dl className="area-fight-stats [&_dd]:wrap-anywhere mt-2 grid min-w-0 grid-cols-fight-stats gap-x-2 text-sm [&>div]:col-span-full [&>div]:grid [&>div]:grid-cols-subgrid [&>div]:py-0.5 [&_dd]:min-w-0 [&_dt]:whitespace-nowrap [&_dt]:font-semibold [&_dt]:text-muted">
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
      className="area-fight-progress flex flex-wrap gap-x-3 text-sm"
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

function FightHitPoints({
  monster,
  hitPointsLeft,
}: Pick<FightInProgress, "monster" | "hitPointsLeft">): JSX.Element {
  const left = FIGHTS_COPY.points(monster, hitPointsLeft);
  const total = FIGHTS_COPY.points(monster, monster.hitPoints);
  const countsWords = FIGHTS_COPY.countsWords(monster);
  return (
    <VitalRows compact={true}>
      <VitalLabel compact={true}>
        {countsWords && (
          <Feather aria-hidden="true" className="size-4 shrink-0 text-health" />
        )}
        {!countsWords && <Icon className="text-health" name="heart" />}
        {FIGHTS_COPY.remainingLabel(monster)}
      </VitalLabel>
      <HealthMeter
        aria-label={FIGHTS_COPY.meter(monster)}
        max={total}
        min={0}
        value={left}
      />
      <VitalValue>
        <strong className="text-health">{formatAmount(left)}</strong>{" "}
        <span className="text-muted">{FIGHTS_COPY.outOf(total)}</span>
      </VitalValue>
    </VitalRows>
  );
}

function FightPortrait({
  monster,
  showStatSheet,
  result,
  canFlee,
  busy,
  flee,
}: {
  readonly monster: Monster | undefined;
  readonly showStatSheet: boolean;
  readonly result: boolean;
  readonly canFlee: boolean;
  readonly busy: boolean;
  readonly flee: () => void;
}): JSX.Element | null {
  if (monster === undefined) {
    return null;
  }
  let figureLayout = "area-fight-portrait w-fight-portrait";
  let portraitStyle =
    "aspect-square rounded-box border border-line bg-background";
  if (showStatSheet) {
    figureLayout =
      "aspect-trading-card h-full max-h-fight-illustration-max-height min-w-fight-illustration";
    portraitStyle = `min-h-0 flex-1 ${MONSTER_INK}`;
  } else if (result) {
    portraitStyle += " text-muted";
    figureLayout += " max-w-18";
  } else {
    portraitStyle += " text-foreground";
  }
  return (
    <div className={`flex flex-col ${figureLayout}`}>
      <div
        className={`has-[+button]:border-(length:--action-line-width) relative w-full p-2.5 has-[+button]:rounded-t-action has-[+button]:rounded-b-none has-[+button]:border-line ${portraitStyle}`}
        data-testid="fight-portrait"
      >
        <MonsterArt monster={monster} />
      </div>
      {canFlee === true && (
        <Button
          className="w-full shrink-0 rounded-t-none border-t-0 px-2 text-sm focus-visible:-outline-offset-2"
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

interface SoloFightActions {
  readonly busy: boolean;
  readonly flee: () => void;
}

function useSoloFightActions(
  fight: FightInProgress | undefined,
  headingRef: RefObject<HTMLHeadingElement | null>,
): SoloFightActions {
  const show = useNotification();
  useLayoutEffect(
    () => (): void => {
      show(undefined);
    },
    [show],
  );
  const { start, run, busy } = useGrimoireAction(
    changeFightAction,
    FIGHTS_COPY.unavailable,
  );
  const focusHeading = useCallback((): void => {
    headingRef.current?.focus({ preventScroll: true });
  }, [headingRef]);
  const flee = useCallback((): void => {
    if (fight === undefined) {
      return;
    }
    const { id, monster } = fight;
    focusHeading();
    show(undefined);
    function formProblem(message: string): void {
      show(message, { error: true });
    }
    start(
      { kind: "flee", fight: id },
      {
        keep: () => {
          show(FIGHTS_COPY.fled(monster.name), {
            action: {
              label: PASSAGES_COPY.undo,
              run: (): Promise<boolean> =>
                run(
                  { kind: "undo-flee", fight: id },
                  {
                    keep: () => {
                      show(FIGHTS_COPY.fleeUndone);
                    },
                    formProblem,
                  },
                ),
            },
          });
        },
        formProblem,
      },
    );
  }, [fight, focusHeading, run, show, start]);
  return { busy, flee };
}

function FightOutcome({
  result,
}: {
  readonly result: FightResult;
}): JSX.Element {
  return (
    <>
      <p className="area-fight-action self-start justify-self-end rounded-full border border-current px-2.5 py-0.5 font-heading font-semibold text-muted text-sm group-data-[outcome=defeated]/fight:text-health group-data-[outcome=slaying]/fight:text-experience">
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
  let surfaceClass = "@container min-w-0 p-0";
  let layout = "";
  const details = "min-w-0 p-3.5 has-[>[data-outcome]]:py-2";
  let summary =
    "group/fight data-[active=true]:mb-2.5 data-[active=true]:grid data-[active=true]:grid-fight-summary data-[active=true]:items-center data-[active=true]:gap-x-3 data-[active=true]:gap-y-1.5 @max-fight-summary:data-[active=true]:grid-fight-narrow";
  if (showStatSheet) {
    surfaceClass += " overflow-hidden";
    layout = "grid grid-cols-row-leading";
    summary = "group/fight grid grid-fight-sheet items-center gap-x-3";
  }
  return (
    <Card
      aria-labelledby={headingId}
      className={surfaceClass}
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
    </Card>
  );
}

interface FightCardProps {
  readonly view: Pick<FightView, "fight" | "result" | "blockers">;
}

function FightCardContents({
  view: { fight, result, blockers },
}: FightCardProps): JSX.Element | null {
  const headingId = useId();
  const headingRef = useRef<HTMLHeadingElement>(null);
  const { busy, flee } = useSoloFightActions(fight, headingRef);
  if (fight === undefined && result === undefined) {
    return null;
  }
  let shown: FightResult | undefined;
  let label: string = FIGHTS_COPY.heading;
  let headingClass =
    "wrap-anywhere font-heading font-semibold text-2xl text-primary";
  if (fight === undefined) {
    shown = result;
    label = FIGHTS_COPY.resultHeading;
    headingClass = MONSTER_NAME_CLASSES;
  }
  const monster = fight?.monster ?? result?.monster;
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
            <h2
              className={headingClass}
              id={headingId}
              ref={headingRef}
              tabIndex={-1}
            >
              {monster?.name}
            </h2>
            <p className={FIGHT_LABEL}>{label}</p>
          </div>
          {shown !== undefined && <FightOutcome result={shown} />}
          {fight !== undefined && <FightProgress fight={fight} />}
        </>
      }
    >
      {fight === undefined && blockers.length > 0 && (
        <FightBlockers blockers={blockers} />
      )}
      {fight === undefined && blockers.length === 0 && (
        <Button
          asChild={true}
          className="self-start text-sm"
          variant="secondary"
        >
          <Link href="/badlands">
            {FIGHTS_COPY.choose} <ArrowRight aria-hidden="true" />
          </Link>
        </Button>
      )}
    </FightCardLayout>
  );
}

function FightCard(props: FightCardProps): JSX.Element {
  const { fight, result } = props.view;
  return <FightCardContents key={fight?.id ?? result?.fightId} {...props} />;
}

export { FightCard };
