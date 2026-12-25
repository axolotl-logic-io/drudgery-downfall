"use client";

import { type JSX, useId } from "react";
import { Button } from "@/components/base/button.tsx";
import { Card, CardBody } from "@/components/base/card.tsx";
import { Icon } from "@/components/base/icon.tsx";
import { mergeClasses } from "@/components/base/merge-classes.ts";
import {
  FIGHT_HEADING_CLASSES,
  FIGHT_LABEL_CLASSES,
  FIGHT_PORTRAIT_STRETCH_CLASSES,
} from "@/components/features/fights/fight-classes.ts";
import { FightPortrait } from "@/components/features/fights/fight-portrait.tsx";
import {
  FightHitPoints,
  FightStatSheet,
} from "@/components/features/fights/fight-stats.tsx";
import { FIGHTS_COPY } from "@/copy/features/fights/fights.ts";
import { HEALTH_COPY } from "@/copy/features/health/health.ts";
import type { BestiaryRow } from "@/domain/features/fights/bestiary.ts";
import type { FightInProgress } from "@/domain/features/fights/fight.ts";
import type { Monster, MonsterId } from "@/domain/features/fights/monsters.ts";
import { useFlee } from "@/hooks/features/fights/use-flee.ts";

// A monster's card, laid out as the fight card on Home lays out a fight in
// progress: the portrait beside the name and stat sheet.
const CARD_LAYOUT = "grid h-full grid-cols-row-leading overflow-hidden";
const NOTE_CLASS = "text-muted text-sm";

// What a card offers: Fight for a monster the user can choose, or why they
// can't. The card of the monster they are fighting offers Flee beneath its
// portrait.
function CardAction({
  monster,
  fight,
  reason,
  busy,
  starting,
  onFight,
}: {
  readonly monster: Monster;
  readonly fight: FightInProgress | undefined;
  readonly reason: string | undefined;
  readonly busy: boolean;
  readonly starting: boolean;
  readonly onFight: (() => void) | undefined;
}): JSX.Element | null {
  const reasonId = useId();
  if (fight?.monster.id === monster.id) {
    return null;
  }
  if (fight !== undefined) {
    return (
      <p className={mergeClasses(NOTE_CLASS, "mt-auto pt-3")}>
        {FIGHTS_COPY.finishFightFirst(fight.monster.name)}
      </p>
    );
  }
  if (onFight === undefined) {
    return null;
  }
  const description: string | undefined =
    reason === undefined ? undefined : reasonId;
  return (
    <div className="mt-auto flex flex-col items-start gap-2 pt-3">
      <Button
        aria-describedby={description}
        aria-label={FIGHTS_COPY.fightMonster(monster.name)}
        busy={starting}
        disabled={(busy && !starting) || reason !== undefined}
        onClick={onFight}
        size="sm"
        variant="primary"
      >
        {FIGHTS_COPY.fight}
      </Button>
      {reason !== undefined && (
        <p className={NOTE_CLASS} id={reasonId}>
          {reason}
        </p>
      )}
    </div>
  );
}

// An unlocked monster's card: its portrait, name and stat sheet, and the
// fight's meter while the user fights it.
function MonsterCard({
  row: { monster, slayings },
  fight,
  reason,
  onFight,
  busy,
  starting,
}: {
  readonly row: BestiaryRow;
  readonly fight: FightInProgress | undefined;
  readonly reason: string | undefined;
  readonly onFight: ((monster: MonsterId) => void) | undefined;
  // Whether a fight with any monster is being saved.
  readonly busy: boolean;
  // Whether that fight is with this monster.
  readonly starting: boolean;
}): JSX.Element {
  const fighting: FightInProgress | undefined =
    fight?.monster.id === monster.id ? fight : undefined;
  const { busy: fleeing, flee, headingRef } = useFlee(fighting);
  const fightMonster: (() => void) | undefined =
    onFight === undefined
      ? undefined
      : (): void => {
          onFight(monster.id);
        };
  let label = HEALTH_COPY.circle(monster.circle);
  let tone: "plain" | "health" = "plain";
  if (fighting !== undefined) {
    label = FIGHTS_COPY.fightingLabel;
    tone = "health";
  }
  return (
    <li className="@container min-w-0">
      <Card as="div" className={CARD_LAYOUT} tone={tone}>
        <FightPortrait monster={monster} variant="badlands">
          {fighting !== undefined && (
            <Button
              attached={true}
              busy={fleeing}
              onClick={flee}
              variant="secondary"
            >
              {FIGHTS_COPY.flee}
            </Button>
          )}
        </FightPortrait>
        <CardBody className="flex flex-col">
          <h2 className={FIGHT_HEADING_CLASSES} ref={headingRef} tabIndex={-1}>
            {monster.name}
          </h2>
          <p className={FIGHT_LABEL_CLASSES}>{label}</p>
          {fighting !== undefined && (
            <div className="mt-2">
              <FightHitPoints
                hitPointsLeft={fighting.hitPointsLeft}
                monster={monster}
              />
            </div>
          )}
          <FightStatSheet
            hitPoints={fighting === undefined}
            monster={monster}
          />
          {slayings > 0 && (
            <p className={mergeClasses(NOTE_CLASS, "mt-1.5")}>
              {FIGHTS_COPY.slain(slayings)}
            </p>
          )}
          <CardAction
            busy={busy}
            fight={fight}
            onFight={fightMonster}
            monster={monster}
            reason={reason}
            starting={starting}
          />
        </CardBody>
      </Card>
    </li>
  );
}

// A circle the user hasn't reached: a padlock where the portrait would be.
function LockedCard({ circle }: { readonly circle: number }): JSX.Element {
  return (
    <li className="@container min-w-0">
      <Card as="div" className={CARD_LAYOUT} tone="muted">
        <div
          aria-hidden="true"
          className={mergeClasses(
            "grid place-items-center border-e border-line-soft bg-background",
            FIGHT_PORTRAIT_STRETCH_CLASSES,
          )}
        >
          <Icon line="glyph" name="lock" size="panel" />
        </div>
        <CardBody className="flex flex-col">
          <h2 className={mergeClasses(FIGHT_HEADING_CLASSES, "text-muted")}>
            {FIGHTS_COPY.locked}
          </h2>
          <p className={FIGHT_LABEL_CLASSES}>{HEALTH_COPY.circle(circle)}</p>
        </CardBody>
      </Card>
    </li>
  );
}

export { LockedCard, MonsterCard };
