"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";
import { type JSX, type ReactNode, useId } from "react";
import { Button } from "@/components/base/button.tsx";
import { buttonAppearance } from "@/components/base/button-appearance.ts";
import { HeldRoom } from "@/components/base/held-room.tsx";
import { Icon } from "@/components/base/icon.tsx";
import { mergeClasses } from "@/components/base/merge-classes.ts";
import { TextLink } from "@/components/base/typography.tsx";
import {
  FIGHT_HEADING_CLASSES,
  FIGHT_LABEL_CLASSES,
  MONSTER_NAME_CLASSES,
} from "@/components/features/fights/fight-classes.ts";
import { FightPortrait } from "@/components/features/fights/fight-portrait.tsx";
import {
  FightHitPoints,
  FightStatSheet,
} from "@/components/features/fights/fight-stats.tsx";
import type { FightView } from "@/components/features/fights/fight-view.ts";
import { HealthChange } from "@/components/features/fights/health-change.tsx";
import { STREAKS_ID } from "@/components/features/streaks/streaks-id.ts";
import { BADLANDS_PATH } from "@/constants/shared/routes.ts";
import type { FightInProgress } from "@/domain/features/fights/fight.ts";
import type { FightResult } from "@/domain/features/health/health.ts";
import { useFlee } from "@/hooks/features/fights/use-flee.ts";

const FIGHT_LINE = "area-fight-line font-heading text-muted text-sm italic";

function ResultEffects({
  result: { experience, health },
}: {
  readonly result: FightResult;
}): JSX.Element | null {
  const t = useTranslations();
  if (experience <= 0 && health >= 0) {
    return null;
  }
  return (
    <ul
      aria-label={t("fights.effects")}
      className="flex flex-wrap gap-x-3 text-sm area-fight-progress"
    >
      {experience > 0 && (
        <HealthChange kind="experience">
          {t("experience.worth", { experience })}
        </HealthChange>
      )}
      {health < 0 && (
        <HealthChange kind="damage">
          {t("fights.healthLost", { amount: -health })}
        </HealthChange>
      )}
    </ul>
  );
}

function FightOutcome({
  result,
}: {
  readonly result: FightResult;
}): JSX.Element {
  const t = useTranslations();
  return (
    <>
      <p className="self-start justify-self-end rounded-full border border-current px-2.5 py-0.5 font-heading text-sm font-semibold text-muted area-fight-action group-data-[outcome=defeated]/fight:text-health group-data-[outcome=slaying]/fight:text-experience">
        {t(`fights.outcome.${result.outcome}`)}
      </p>
      <p className={FIGHT_LINE}>
        {t(`fights.result.${result.outcome}`, { monster: result.monster.name })}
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
      <div className="mt-2 area-fight-progress">
        <FightHitPoints
          hitPointsLeft={fight.hitPointsLeft}
          monster={fight.monster}
        />
      </div>
      <FightStatSheet className="area-fight-stats" monster={fight.monster} />
    </>
  );
}

type CardState = "fight" | "result" | "empty";

const CARD_CLASSES: Readonly<
  Record<
    CardState,
    {
      readonly surface?: string;
      readonly layout?: string;
      readonly details: string;
      readonly summary?: string;
    }
  >
> = {
  fight: {
    surface: "overflow-hidden",
    layout: "grid grid-cols-row-leading",
    details: "min-w-0 p-3.5",
    summary: "grid grid-fight-sheet items-center gap-x-3",
  },
  result: {
    details: "min-w-0 py-2",
    summary:
      "group/fight mb-2.5 grid grid-fight-summary items-center gap-x-3 gap-y-1.5 @max-fight-summary:grid-fight-narrow",
  },
  empty: { details: "min-w-0" },
};

function FightCardLayout({
  headingId,
  state,
  outcome,
  figure,
  identity,
  children,
}: {
  readonly headingId: string;
  readonly state: CardState;
  readonly outcome: FightResult["outcome"] | undefined;
  readonly figure: ReactNode;
  readonly identity: JSX.Element;
  readonly children: ReactNode;
}): JSX.Element {
  const { surface, layout, details, summary } = CARD_CLASSES[state];
  let Surface: "div" | "section" = "section";
  let labelledBy: string | undefined = headingId;
  if (state === "empty") {
    Surface = "div";
    labelledBy = undefined;
  }
  return (
    <Surface
      aria-labelledby={labelledBy}
      className={mergeClasses("@container min-w-0", surface)}
    >
      <HeldRoom>
        <div className={layout}>
          {state === "fight" && figure}
          <div className={details}>
            <div className={summary} data-outcome={outcome}>
              {state === "result" && figure}
              {identity}
            </div>
            {children}
          </div>
        </div>
      </HeldRoom>
    </Surface>
  );
}

interface FightCardProps {
  readonly view: Pick<FightView, "fight" | "result" | "needsHealing">;
}

function FightCardContents({
  view: { fight, result, needsHealing },
}: FightCardProps): JSX.Element {
  const t = useTranslations();
  const headingId = useId();
  const { busy, flee, headingRef } = useFlee(fight);
  let state: CardState = "empty";
  let shown: FightResult | undefined;
  let label: string = t("home.widgets.fight.name");
  let headingClass: string = FIGHT_HEADING_CLASSES;
  let figure: ReactNode;
  if (fight !== undefined) {
    state = "fight";
    figure = (
      <FightPortrait monster={fight.monster} variant="sheet">
        <Button attached={true} busy={busy} onClick={flee} variant="secondary">
          {t("fights.flee")}
        </Button>
      </FightPortrait>
    );
  } else if (result !== undefined) {
    state = "result";
    shown = result;
    label = t("fights.resultHeading");
    headingClass = MONSTER_NAME_CLASSES;
    figure = <FightPortrait monster={result.monster} variant="result" />;
  }
  const monster = fight?.monster ?? shown?.monster;
  return (
    <FightCardLayout
      headingId={headingId}
      state={state}
      outcome={shown?.outcome}
      figure={figure}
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
                  {t("home.widgets.fight.name")}
                </h4>
                {!needsHealing && (
                  <p className="mt-1 mb-2.5 text-sm text-muted">
                    {t("fights.noMonster", { button: t("fights.choose") })}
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
      {needsHealing === true && (
        <p className="mb-2.5 text-sm wrap-anywhere">
          {t("fights.noHealth")}{" "}
          <TextLink
            className="pointer-coarse:inline-flex pointer-coarse:min-h-target pointer-coarse:max-w-full pointer-coarse:min-w-target pointer-coarse:items-center pointer-coarse:wrap-anywhere"
            href={`/#${STREAKS_ID}`}
          >
            {t("fights.healAction")}
          </TextLink>
        </p>
      )}
      {fight === undefined && !needsHealing && (
        <Link
          href={BADLANDS_PATH}
          {...buttonAppearance({
            className: "self-start text-sm",
            variant: "secondary",
          })}
        >
          {t("fights.choose")} <Icon name="arrow-right" />
        </Link>
      )}
    </FightCardLayout>
  );
}

function FightCard(props: FightCardProps): JSX.Element {
  const { fight, result } = props.view;
  return <FightCardContents key={fight?.id ?? result?.fightId} {...props} />;
}

export { FightCard };
