"use client";

import { useTranslations } from "next-intl";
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
import type { BestiaryRow } from "@/domain/features/fights/bestiary.ts";
import type { FightInProgress } from "@/domain/features/fights/fight.ts";
import type { MonsterId } from "@/domain/features/fights/monsters.ts";
import { useFlee } from "@/hooks/features/fights/use-flee.ts";

const CARD_LAYOUT = "grid h-full grid-cols-row-leading overflow-hidden";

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
  readonly busy: boolean;
  readonly starting: boolean;
}): JSX.Element {
  const t = useTranslations();
  const fighting: FightInProgress | undefined =
    fight?.monster.id === monster.id ? fight : undefined;
  const { busy: fleeing, flee, headingRef } = useFlee(fighting);
  const noteId = useId();
  let note: string | undefined = reason;
  if (fight !== undefined) {
    note =
      fighting === undefined
        ? t("fights.finishFightFirst", { monster: fight.monster.name })
        : undefined;
  }
  let label = t("health.circle", { circle: monster.circle });
  let tone: "plain" | "health" = "plain";
  if (fighting !== undefined) {
    label = t("fights.fightingLabel");
    tone = "health";
  }
  return (
    <li className="@container min-w-0">
      <Card as="div" className={CARD_LAYOUT} tone={tone}>
        <FightPortrait monster={monster} variant="sheet">
          {fighting !== undefined && (
            <Button
              attached={true}
              busy={fleeing}
              onClick={flee}
              variant="secondary"
            >
              {t("fights.flee")}
            </Button>
          )}
          {fight === undefined && onFight !== undefined && (
            <Button
              aria-describedby={reason === undefined ? undefined : noteId}
              aria-label={t("fights.fightMonster", { monster: monster.name })}
              attached={true}
              busy={starting}
              disabled={(busy && !starting) || reason !== undefined}
              onClick={(): void => {
                onFight(monster.id);
              }}
              variant="secondary"
            >
              {t("fights.fight")}
            </Button>
          )}
        </FightPortrait>
        <CardBody className="flex flex-col">
          <div className="flex flex-wrap items-center justify-between gap-x-2">
            <h2
              className={FIGHT_HEADING_CLASSES}
              ref={headingRef}
              tabIndex={-1}
            >
              {monster.name}
            </h2>
            <p className="rounded-full border border-line bg-background px-2 text-xs leading-4.5 font-semibold text-foreground">
              {t("fights.slain", { count: slayings })}
            </p>
          </div>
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
          {note !== undefined && (
            <p className="mt-auto pt-3 text-sm text-muted" id={noteId}>
              {note}
            </p>
          )}
        </CardBody>
      </Card>
    </li>
  );
}

function LockedCard({ circle }: { readonly circle: number }): JSX.Element {
  const t = useTranslations();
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
            {t("fights.locked")}
          </h2>
          <p className={FIGHT_LABEL_CLASSES}>
            {t("health.circle", { circle })}
          </p>
        </CardBody>
      </Card>
    </li>
  );
}

export { LockedCard, MonsterCard };
