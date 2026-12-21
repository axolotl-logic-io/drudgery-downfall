"use client";

import { type JSX, useCallback, useId, useRef, useState } from "react";
import { changeFightAction } from "@/actions/fights/fight-actions.ts";
import { FightBlockers } from "@/client/features/fights/fight-blockers.tsx";
import {
  FightHitPoints,
  FightPortrait,
} from "@/client/features/fights/fight-card.tsx";
import { useFlee } from "@/client/features/fights/use-flee.ts";
import { Button } from "@/client/shared/ui/button.tsx";
import {
  useGrimoireAction,
  useGrimoireActionNotification,
} from "@/client/shared/use-grimoire-action.ts";
import type { BestiaryRow } from "@/shared/domain/fights/bestiary.ts";
import type { FightInProgress } from "@/shared/domain/fights/fight.ts";
import {
  canHit,
  type Monster,
  type MonsterId,
} from "@/shared/domain/fights/monsters.ts";
import { formatCount } from "@/shared/presentation/copy/count.ts";
import { FIGHTS_COPY } from "@/shared/presentation/copy/fights.ts";
import type { BadlandsView } from "@/shared/presentation/fights/badlands-view.ts";
import {
  FIGHT_HEADING_CLASSES,
  FIGHT_LABEL_CLASSES,
  FIGHT_PORTRAIT_STRETCH_CLASSES,
  FIGHT_STAT_SHEET_CLASSES,
} from "@/shared/presentation/fights/fight-classes.ts";
import {
  MonsterAttackStat,
  MonsterMedallion,
} from "@/shared/presentation/fights/monster-details.tsx";
import { Card } from "@/shared/presentation/ui/card.tsx";
import { Notice } from "@/shared/presentation/ui/form-message.tsx";
import { Icon } from "@/shared/presentation/ui/icon.tsx";
import { WorkspaceContent } from "@/shared/presentation/ui/page-workspace.tsx";
import { TextLink } from "@/shared/presentation/ui/typography.tsx";

// Starts a fight with a monster.
type Choose = (monster: MonsterId) => void;

// A monster's card, laid out as the fight card on Home lays out a fight in
// progress: the portrait beside the name and stat sheet.
const CARD_CLASS =
  "grid h-full grid-cols-row-leading overflow-hidden p-0 data-[fighting=true]:border-health";
const DETAILS_CLASS = "flex min-w-0 flex-col p-3.5";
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
      <p className={`${NOTE_CLASS} mt-auto pt-3`}>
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
    <div className="mt-auto flex flex-col items-start gap-1.5 pt-3">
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
  if (fighting !== undefined) {
    label = FIGHTS_COPY.fightingLabel;
  }
  return (
    <li className="@container min-w-0">
      <Card
        as="div"
        className={CARD_CLASS}
        data-fighting={fighting !== undefined}
      >
        <FightPortrait
          busy={flee.busy}
          canFlee={fighting !== undefined}
          flee={flee.flee}
          monster={monster}
          result={false}
          showStatSheet={true}
          stretch={true}
        />
        <div className={DETAILS_CLASS}>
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
          <dl className={`mt-2 ${FIGHT_STAT_SHEET_CLASSES}`}>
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
            <p className={`${NOTE_CLASS} mt-1.5`}>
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
        </div>
      </Card>
    </li>
  );
}

// A circle the user hasn't reached: a padlock where the portrait would be.
function LockedCard({ circle }: { readonly circle: number }): JSX.Element {
  return (
    <li className="@container min-w-0">
      <Card
        as="div"
        className={`${CARD_CLASS} bg-bestiary-locked text-muted`}
        data-locked="true"
      >
        <div
          aria-hidden="true"
          className={`grid place-items-center border-line/50 border-e bg-background ${FIGHT_PORTRAIT_STRETCH_CLASSES}`}
        >
          <Icon line="glyph" name="lock" size="panel" />
        </div>
        <div className={DETAILS_CLASS}>
          <h2 className={`${FIGHT_HEADING_CLASSES} text-muted`}>
            {FIGHTS_COPY.locked}
          </h2>
          <p className={FIGHT_LABEL_CLASSES}>{FIGHTS_COPY.circle(circle)}</p>
        </div>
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
    <WorkspaceContent className="@container">
      {fight !== undefined && (
        <Notice
          leading={
            <MonsterMedallion monster={fight.monster} showBadge={false} />
          }
        >
          {FIGHTS_COPY.finishFight(fight.monster.name)}{" "}
          <TextLink
            className="wrap-anywhere min-w-target font-semibold"
            href="/"
            ref={focusFightLink}
          >
            {FIGHTS_COPY.fightOnHome}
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
        <FightBlockers blockers={blockers} className="mb-0 text-muted" />
      )}
      <p className="mt-2 border-line/45 border-t pt-2 text-muted text-xs">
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
    </WorkspaceContent>
  );
}

export { Badlands };
