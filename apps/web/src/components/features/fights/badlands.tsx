"use client";

import { type JSX, useCallback, useId, useRef, useState } from "react";
import { changeFightAction } from "@/actions/fights/fight-actions.ts";
import type { BadlandsView } from "@/components/features/fights/badlands-view.ts";
import { FightBlockers } from "@/components/features/fights/fight-blockers.tsx";
import {
  FightHitPoints,
  FightPortrait,
} from "@/components/features/fights/fight-card.tsx";
import {
  FIGHT_HEADING_CLASSES,
  FIGHT_LABEL_CLASSES,
  FIGHT_PORTRAIT_STRETCH_CLASSES,
  FIGHT_STAT_SHEET_CLASSES,
} from "@/components/features/fights/fight-classes.ts";
import {
  MonsterAttackStat,
  MonsterMedallion,
} from "@/components/features/fights/monster-details.tsx";
import { Button } from "@/components/ui/button.tsx";
import { Card, CardBody } from "@/components/ui/card.tsx";
import { Notice } from "@/components/ui/form-message.tsx";
import { Icon } from "@/components/ui/icon.tsx";
import { mergeClasses } from "@/components/ui/merge-classes.ts";
import { Stack } from "@/components/ui/stack.tsx";
import { TextLink } from "@/components/ui/typography.tsx";
import { formatCount } from "@/copy/count.ts";
import { FIGHTS_COPY } from "@/copy/fights.ts";
import type { BestiaryRow } from "@/domain/fights/bestiary.ts";
import type { FightInProgress } from "@/domain/fights/fight.ts";
import type { Monster, MonsterId } from "@/domain/fights/monsters.ts";
import { useFlee } from "@/hooks/use-flee.ts";
import {
  useGrimoireAction,
  useGrimoireActionNotification,
} from "@/hooks/use-grimoire-action.ts";
import { canHit } from "@/shared/rules/fights/monsters.ts";

// Starts a fight with a monster.
type Choose = (monster: MonsterId) => void;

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
  fightMonster,
}: {
  readonly monster: Monster;
  readonly fight: FightInProgress | undefined;
  readonly reason: string | undefined;
  readonly busy: boolean;
  readonly fightMonster: (() => void) | undefined;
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
  if (fightMonster === undefined) {
    return null;
  }
  let description: string | undefined;
  if (reason !== undefined) {
    description = reasonId;
  }
  return (
    <div className="mt-auto flex flex-col items-start gap-2 pt-3">
      <Button
        aria-describedby={description}
        aria-label={FIGHTS_COPY.fightMonster(monster.name)}
        disabled={busy || reason !== undefined}
        onClick={fightMonster}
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
  choose,
  busy,
}: {
  readonly row: BestiaryRow;
  readonly fight: FightInProgress | undefined;
  readonly reason: string | undefined;
  readonly choose: Choose | undefined;
  readonly busy: boolean;
}): JSX.Element {
  const headingRef = useRef<HTMLHeadingElement>(null);
  const focusHeading = useCallback((): void => {
    headingRef.current?.focus({ preventScroll: true });
  }, []);
  let fighting: FightInProgress | undefined;
  if (fight?.monster.id === monster.id) {
    fighting = fight;
  }
  const flee = useFlee(fighting, focusHeading);
  let fightMonster: (() => void) | undefined;
  if (choose !== undefined) {
    fightMonster = (): void => {
      choose(monster.id);
    };
  }
  let label = FIGHTS_COPY.circle(monster.circle);
  let tone: "plain" | "health" = "plain";
  if (fighting !== undefined) {
    label = FIGHTS_COPY.fightingLabel;
    tone = "health";
  }
  return (
    <li className="@container min-w-0">
      <Card as="div" className={CARD_LAYOUT} tone={tone}>
        <FightPortrait
          busy={flee.busy}
          canFlee={fighting !== undefined}
          flee={flee.flee}
          monster={monster}
          result={false}
          showStatSheet={true}
          stretch={true}
        />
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
          <dl className={mergeClasses("mt-2", FIGHT_STAT_SHEET_CLASSES)}>
            {fighting === undefined && (
              <div>
                <dt>{FIGHTS_COPY.hitPointsLabel}</dt>
                <dd>{formatCount(monster.hitPoints)}</dd>
              </div>
            )}
            <div>
              <dt>{FIGHTS_COPY.weakAgainstLabel}</dt>
              <dd>{FIGHTS_COPY.weakness(monster)}</dd>
            </div>
            <MonsterAttackStat monster={monster} />
          </dl>
          {slayings !== undefined && (
            <p className={mergeClasses(NOTE_CLASS, "mt-1.5")}>
              {FIGHTS_COPY.slain(slayings.count)}
            </p>
          )}
          <CardAction
            busy={busy}
            fight={fight}
            fightMonster={fightMonster}
            monster={monster}
            reason={reason}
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
      <Card as="div" className={CARD_LAYOUT} tone="locked" data-locked="true">
        <div
          aria-hidden="true"
          className={mergeClasses(
            "grid place-items-center border-e border-line/50 bg-background",
            FIGHT_PORTRAIT_STRETCH_CLASSES,
          )}
        >
          <Icon line="glyph" name="lock" size="panel" />
        </div>
        <CardBody className="flex flex-col">
          <h2 className={mergeClasses(FIGHT_HEADING_CLASSES, "text-muted")}>
            {FIGHTS_COPY.locked}
          </h2>
          <p className={FIGHT_LABEL_CLASSES}>{FIGHTS_COPY.circle(circle)}</p>
        </CardBody>
      </Card>
    </li>
  );
}

function Badlands({ view }: { readonly view: BadlandsView }): JSX.Element {
  const { fight, blockers, work, withinReach, lockedCircles } = view;
  const report = useGrimoireActionNotification();
  const { start, busy } = useGrimoireAction(
    changeFightAction,
    FIGHTS_COPY.unavailable,
  );
  const [startedFight, setStartedFight] = useState(false);
  const focusFightLink = useCallback(
    (link: HTMLAnchorElement | null): void => {
      if (startedFight === true) {
        link?.focus();
      }
    },
    [startedFight],
  );
  const choose = useCallback<Choose>(
    (monster) => {
      start(
        { kind: "start", monster },
        {
          keep: () => {
            setStartedFight(true);
          },
          report,
        },
      );
    },
    [report, start],
  );
  let fightChoice: Choose | undefined;
  if (fight === undefined && blockers.length === 0) {
    fightChoice = choose;
  }
  return (
    <Stack className="@container" gap={4}>
      {fight !== undefined && (
        <Notice
          leading={
            <MonsterMedallion monster={fight.monster} showBadge={false} />
          }
        >
          {FIGHTS_COPY.finishFight(fight.monster.name)}{" "}
          <TextLink
            className="min-w-target wrap-anywhere"
            href="/"
            ref={focusFightLink}
          >
            <span className="font-semibold">{FIGHTS_COPY.fightOnHome}</span>
          </TextLink>
        </Notice>
      )}
      <ul
        aria-label={FIGHTS_COPY.monstersLabel}
        className="grid grid-cols-badlands-monsters gap-4"
      >
        {withinReach.map((row) => {
          let reason: string | undefined;
          if (fightChoice !== undefined && !canHit(row.monster, work)) {
            reason = FIGHTS_COPY.requiredWork(row.monster);
          }
          return (
            <MonsterCard
              busy={busy}
              choose={fightChoice}
              fight={fight}
              key={row.monster.id}
              reason={reason}
              row={row}
            />
          );
        })}
        {lockedCircles.map((circle) => (
          <LockedCard circle={circle} key={circle} />
        ))}
      </ul>
      {fight === undefined && blockers.length > 0 && (
        <div className="text-muted">
          <FightBlockers blockers={blockers} />
        </div>
      )}
      <p className="mt-2 border-t border-line/45 pt-2 text-xs text-muted">
        {FIGHTS_COPY.artCredit(
          <TextLink as="a" href={FIGHTS_COPY.artSource} key="source">
            {FIGHTS_COPY.artSourceName}
          </TextLink>,
          <TextLink
            href="/licenses/monster-art.txt"
            key="license"
            prefetch={false}
            rel="license"
          >
            {FIGHTS_COPY.artLicense}
          </TextLink>,
        )}
      </p>
    </Stack>
  );
}

export { Badlands };
