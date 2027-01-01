"use client";

import { useTranslations } from "next-intl";
import { type JSX, useState } from "react";
import { givePotionAction } from "@/actions/features/potions/potion-actions.ts";
import { MAX_HEALTH } from "@/data/features/health/health.ts";
import type { PotionCounts, PotionKind } from "@/domain/features/potions/potions.ts";
import type { FighterId } from "@/domain/features/skirmishes/skirmish.ts";
import { potionFor } from "@/rules/features/potions/potions.ts";
import type { SkirmishFighter, SkirmishView } from "@/shared/features/skirmishes/skirmish-view.ts";
import { Button } from "@/web/base/button.tsx";
import { mergeClasses } from "@/web/base/merge-classes.ts";
import { HealthMeter } from "@/web/features/health/health-meter.tsx";
import { fighterName } from "@/web/features/skirmishes/fighter-names.ts";
import { isDoomed, sharedAttack } from "@/web/features/skirmishes/fighters-in-need.ts";
import { useAction } from "@/web/shared/use-action.ts";

const FIGHTERS_AT_FIRST = 5;

function FighterHealth({
  fighter: { health },
  attack,
}: {
  readonly fighter: SkirmishFighter;
  readonly attack: number | undefined;
}): JSX.Element {
  const t = useTranslations();
  if (health === 0) {
    return <span className="text-sm text-muted">{t("skirmish.dead")}</span>;
  }
  const doomed = isDoomed({ health }, attack);
  return (
    <span className={mergeClasses("text-sm", doomed ? "text-health" : "text-muted")}>
      {t(doomed ? "skirmish.doomed" : "skirmish.healthLeft", { health })}
    </span>
  );
}

function FighterRow({
  fighter,
  name,
  attack,
  potions,
  busy,
  onGive,
}: {
  readonly fighter: SkirmishFighter;
  readonly name: string;
  readonly attack: number | undefined;
  readonly potions: PotionCounts;
  readonly busy: boolean;
  readonly onGive: (potion: PotionKind) => void;
}): JSX.Element {
  const t = useTranslations();
  const { health } = fighter;
  const helpful = potionFor(health);
  const potion = helpful ?? "healing";
  const deed = potion === "healing" ? "heal" : "resurrect";
  return (
    <li className="flex items-center gap-3.5 border-b border-line-row py-2">
      <div className="min-w-0 flex-1">
        <p className="mb-1 flex flex-wrap items-baseline gap-x-2">
          <strong className="font-semibold wrap-anywhere">{name}</strong>
          <FighterHealth attack={attack} fighter={fighter} />
        </p>
        <HealthMeter
          aria-label={t("skirmish.healthOf", { fighter: name })}
          max={MAX_HEALTH}
          min={0}
          value={health}
        />
      </div>
      <Button
        aria-label={t(`skirmish.${deed}Named`, { fighter: name })}
        busy={busy}
        className="min-w-26"
        disabled={helpful === undefined || potions[potion] === 0}
        onClick={(): void => {
          onGive(potion);
        }}
        variant={potion === "healing" ? "secondary" : "primary"}
      >
        {t(`skirmish.${deed}`)}
      </Button>
    </li>
  );
}

function Fighters({
  view,
  own,
  potions,
}: {
  readonly view: SkirmishView;
  readonly own: FighterId | undefined;
  readonly potions: PotionCounts;
}): JSX.Element {
  const t = useTranslations();
  const { start, busy } = useAction(t("potions.useFailed"));
  const { fighters } = view;
  const [showsAll, setShowsAll] = useState(false);
  const shown = showsAll ? fighters : fighters.slice(0, FIGHTERS_AT_FIRST);
  return (
    <>
      <ul className="-mt-2">
        {shown.map((fighter) => (
          <FighterRow
            attack={sharedAttack(view)}
            busy={busy}
            fighter={fighter}
            key={fighter.id}
            name={fighterName(t, fighter, own)}
            onGive={(potion): void => {
              start(() => givePotionAction({ potion, fighter: fighter.id }));
            }}
            potions={potions}
          />
        ))}
      </ul>
      <div className="flex flex-wrap items-center justify-between gap-2 pt-2.5">
        <p className="text-sm text-muted">{t("potions.carried", { ...potions })}</p>
        {fighters.length > FIGHTERS_AT_FIRST && (
          <Button
            aria-expanded={showsAll}
            onClick={(): void => {
              setShowsAll(!showsAll);
            }}
            variant="secondary"
          >
            {showsAll ? t("skirmish.showFewer") : t("skirmish.showAll", { count: fighters.length })}
          </Button>
        )}
      </div>
    </>
  );
}

export { Fighters };
