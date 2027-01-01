"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";
import { type JSX, type ReactNode, useId } from "react";
import type { Monster } from "@/domain/features/fights/monsters.ts";
import type { SkirmishEnding } from "@/domain/features/health/health.ts";
import type { SkirmishId } from "@/domain/features/skirmishes/skirmish.ts";
import { FIGHT_PATH, STORE_PATH } from "@/shared/constants/routes.ts";
import { IDLE_ROUNDS } from "@/shared/constants/skirmishes.ts";
import type { SkirmishInProgress } from "@/shared/features/skirmishes/skirmish-view.ts";
import { buttonAppearance } from "@/web/base/button-appearance.ts";
import { HeldRoom } from "@/web/base/held-room.tsx";
import { Icon } from "@/web/base/icon.tsx";
import { mergeClasses } from "@/web/base/merge-classes.ts";
import { TextLink } from "@/web/base/typography.tsx";
import { FIGHT_HEADING_CLASSES, FIGHT_LABEL_CLASSES } from "@/web/features/fights/fight-classes.ts";
import { FightPortrait } from "@/web/features/fights/fight-portrait.tsx";
import { FightHitPoints, FightStatSheet } from "@/web/features/fights/fight-stats.tsx";
import { HealthChange } from "@/web/features/fights/health-change.tsx";
import { WidgetHeading } from "@/web/features/pins/widget-heading.tsx";
import { FleeButton } from "@/web/features/skirmishes/flee-button.tsx";
import { useSkirmishFlee } from "@/web/features/skirmishes/use-skirmish-flee.ts";

interface FinishedFight {
  readonly id: SkirmishId;
  readonly monster: Monster;
  readonly result: SkirmishEnding;
}

const OUTCOME_TONES: Readonly<Record<SkirmishEnding["outcome"], string>> = {
  slaying: "text-experience",
  defeated: "text-health",
  fled: "text-muted",
  idle: "text-muted",
};

function ResultEffects({
  result: { experience, health },
}: {
  readonly result: SkirmishEnding;
}): JSX.Element | null {
  const t = useTranslations();
  if (experience <= 0 && health >= 0) {
    return null;
  }
  return (
    <ul aria-label={t("fights.effects")} className="mt-1 flex flex-wrap gap-x-3 text-sm">
      {experience > 0 && (
        <HealthChange kind="experience">{t("experience.worth", { experience })}</HealthChange>
      )}
      {health < 0 && (
        <HealthChange kind="damage">{t("fights.healthLost", { amount: -health })}</HealthChange>
      )}
    </ul>
  );
}

function OutcomeBadge({ outcome }: Pick<SkirmishEnding, "outcome">): JSX.Element {
  const t = useTranslations();
  return (
    <p
      className={mergeClasses(
        "rounded-full border border-current px-2.5 py-0.5 font-heading text-sm font-semibold",
        OUTCOME_TONES[outcome],
      )}
    >
      {t(`fights.outcome.${outcome}`)}
    </p>
  );
}

function FightOutcome({ monster, result }: FinishedFight): JSX.Element {
  const t = useTranslations();
  return (
    <>
      <p className="mt-2 font-heading text-sm text-muted italic">
        {t(`fights.result.${result.outcome}`, {
          monster: monster.name,
          rounds: IDLE_ROUNDS,
        })}
      </p>
      <ResultEffects result={result} />
    </>
  );
}

function FightProgress({ fight }: { readonly fight: SkirmishInProgress }): JSX.Element {
  return (
    <>
      <div className="mt-2">
        <FightHitPoints hitPointsLeft={fight.hitPointsLeft} monster={fight.monster} />
      </div>
      <FightStatSheet mode={fight.mode} monster={fight.monster} />
    </>
  );
}

function FightCardLayout({
  headingId,
  figure,
  children,
}: {
  readonly headingId: string;
  readonly figure: ReactNode;
  readonly children: ReactNode;
}): JSX.Element {
  const hasFigure = figure !== undefined;
  const Surface = hasFigure ? "section" : "div";
  return (
    <Surface
      aria-labelledby={hasFigure ? headingId : undefined}
      className="@container relative min-w-0 flex-1"
    >
      {hasFigure && (
        <div className="absolute inset-y-0 inset-s-0 grid overflow-hidden rounded-es-box">
          {figure}
        </div>
      )}
      <HeldRoom>
        <div
          className={mergeClasses(
            "flex min-w-0 flex-col p-3",
            hasFigure &&
              "ms-fight-illustration min-h-fight-card @max-fight-stats:min-h-fight-card-narrow",
          )}
        >
          {children}
        </div>
      </HeldRoom>
    </Surface>
  );
}

function HealFirst(): JSX.Element {
  const t = useTranslations();
  return (
    <p className="mt-auto pt-2.5 text-sm wrap-anywhere">
      {t("fights.noHealth")}{" "}
      <TextLink
        className="pointer-coarse:inline-flex pointer-coarse:min-h-target pointer-coarse:max-w-full pointer-coarse:min-w-target pointer-coarse:items-center pointer-coarse:wrap-anywhere"
        href={STORE_PATH}
      >
        {t("fights.healAction")}
      </TextLink>
    </p>
  );
}

function FightLink({ fight }: Pick<FightCardProps["view"], "fight">): JSX.Element {
  const t = useTranslations();
  return (
    <div className="mt-auto pt-2.5">
      <Link
        href={FIGHT_PATH}
        {...buttonAppearance({
          className: "text-sm",
          variant: "secondary",
        })}
      >
        {t(fight === undefined ? "fights.choose" : "skirmish.return")} <Icon name="arrow-right" />
      </Link>
    </div>
  );
}

interface FightCardProps {
  readonly view: {
    readonly fight: SkirmishInProgress | undefined;
    /** How the last fight went for this person. */
    readonly finished: FinishedFight | undefined;
    readonly needsHealing: boolean;
  };
}

function FightCardContents({
  view: { fight, finished, needsHealing },
}: FightCardProps): JSX.Element {
  const t = useTranslations();
  const headingId = useId();
  const { busy, flee, headingRef } = useSkirmishFlee(fight);
  const shown = fight === undefined ? finished : undefined;
  const monster = fight?.monster ?? shown?.monster;
  let figure: ReactNode;
  if (fight !== undefined) {
    figure = (
      <FightPortrait monster={fight.monster} variant="sheet">
        <FleeButton attached={true} busy={busy} onFlee={flee} skirmish={fight} />
      </FightPortrait>
    );
  } else if (shown !== undefined) {
    figure = <FightPortrait monster={shown.monster} variant="result" />;
  }
  return (
    <FightCardLayout headingId={headingId} figure={figure}>
      {monster === undefined ? (
        <>
          <WidgetHeading className="sr-only" id={headingId} ref={headingRef} tabIndex={-1}>
            {t("home.widgets.fight.name")}
          </WidgetHeading>
          {!needsHealing && (
            <p className="mt-1 text-sm text-muted">
              {t("fights.noMonster", { button: t("fights.choose") })}
            </p>
          )}
        </>
      ) : (
        <>
          <div className="flex flex-wrap items-center justify-between gap-x-2">
            <WidgetHeading
              className={FIGHT_HEADING_CLASSES}
              id={headingId}
              ref={headingRef}
              tabIndex={-1}
            >
              {monster.name}
            </WidgetHeading>
            {shown !== undefined && <OutcomeBadge outcome={shown.result.outcome} />}
          </div>
          <p className={FIGHT_LABEL_CLASSES}>
            {shown === undefined ? t("home.widgets.fight.name") : t("fights.resultHeading")}
          </p>
        </>
      )}
      {shown !== undefined && <FightOutcome {...shown} />}
      {fight !== undefined && <FightProgress fight={fight} />}
      {needsHealing && <HealFirst />}
      {(fight !== undefined || !needsHealing) && <FightLink fight={fight} />}
    </FightCardLayout>
  );
}

function FightCard(props: FightCardProps): JSX.Element {
  const { fight, finished } = props.view;
  return <FightCardContents key={fight?.id ?? finished?.id} {...props} />;
}

export { FightCard };
