"use client";

import { LockKeyhole, Swords } from "lucide-react";
import { type JSX, useCallback, useId, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { changeFightAction } from "@/actions/fights/fight-actions.ts";
import { FightBlockers } from "@/components/fight-blockers.tsx";
import { MonsterArt } from "@/components/monster-art.tsx";
import {
  MonsterAttackStat,
  MonsterMedallion,
} from "@/components/monster-details.tsx";
import { Button } from "@/components/ui/button.tsx";
import { Notice } from "@/components/ui/form-message.tsx";
import { WorkspaceContent } from "@/components/ui/page-workspace.tsx";
import { TextLink } from "@/components/ui/typography.tsx";
import { useFlee } from "@/components/use-flee.ts";
import {
  useGrimoireAction,
  useGrimoireActionNotification,
} from "@/components/use-grimoire-action.ts";
import type { BadlandsView } from "@/fights/badlands.ts";
import type { BestiaryRow } from "@/fights/bestiary.ts";
import type { FightInProgress } from "@/fights/fight.ts";
import { canHit, type Monster, type MonsterId } from "@/fights/monsters.ts";
import { formatAmount, formatCount } from "@/ui/copy/count.ts";
import { FIGHTS_COPY } from "@/ui/copy/fights.ts";

// Starts a fight with a monster, and turns its card face up once the fight
// has started.
type Choose = (monster: MonsterId, turnFaceUp: () => void) => void;

// The card's circle as a tarot numeral, with the circle's name for screen
// readers.
function CardNumeral({ circle }: { readonly circle: number }): JSX.Element {
  return (
    <span data-tarot="numeral">
      <span aria-hidden="true">{FIGHTS_COPY.circleNumeral(circle)}</span>
      <span className="sr-only">{FIGHTS_COPY.circle(circle)}</span>
    </span>
  );
}

// The wax seal, label and meter of the monster the user is fighting.
function FightStatus({
  fight: { monster, hitPointsLeft },
}: {
  readonly fight: FightInProgress;
}): JSX.Element {
  const left = FIGHTS_COPY.points(monster, hitPointsLeft);
  const total = FIGHTS_COPY.points(monster, monster.hitPoints);
  return (
    <>
      <span aria-hidden="true" data-tarot="seal">
        <Swords />
      </span>
      <div data-tarot="status">
        <span data-tarot="status-label">{FIGHTS_COPY.fightingLabel}</span>
        <meter
          aria-label={FIGHTS_COPY.meter(monster)}
          data-tarot="meter"
          max={total}
          min={0}
          value={left}
        />
        <span data-tarot="count">
          <span>{FIGHTS_COPY.remainingLabel(monster)}</span>
          <span>
            <strong>{formatAmount(left)}</strong> {FIGHTS_COPY.outOf(total)}
          </span>
        </span>
      </div>
    </>
  );
}

// What the back of a card offers: Flee for the monster the user is
// fighting, Fight for a monster they can choose, or why they can't.
function CardAction({
  monster,
  fight,
  reason,
  busy,
  fightMonster,
  flee,
}: {
  readonly monster: Monster;
  readonly fight: FightInProgress | undefined;
  readonly reason: string | undefined;
  readonly busy: boolean;
  readonly fightMonster: (() => void) | undefined;
  readonly flee: { readonly busy: boolean; readonly flee: () => void };
}): JSX.Element | null {
  const reasonId = useId();
  if (fight?.monster.id === monster.id) {
    return (
      <div data-tarot="actions">
        <Button
          disabled={flee.busy}
          onClick={flee.flee}
          size="sm"
          variant="secondary"
        >
          {FIGHTS_COPY.flee}
        </Button>
      </div>
    );
  }
  if (fight !== undefined) {
    return (
      <p data-tarot="note">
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
    <div data-tarot="actions">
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
        <p data-tarot="note" id={reasonId}>
          {reason}
        </p>
      )}
    </div>
  );
}

// An unlocked monster's card. Its face shows the monster, and the fight's
// seal and meter while the user fights it. Choosing anywhere on the card
// turns it over to the stat sheet and the card's action, and back again.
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
  const backId = useId();
  const [open, setOpen] = useState(false);
  const frontRef = useRef<HTMLButtonElement>(null);
  const backRef = useRef<HTMLButtonElement>(null);
  // The hidden face is inert, so the other face's button can take focus
  // only once React has turned the card.
  const turnOver = useCallback((): void => {
    flushSync(() => {
      setOpen(true);
    });
    backRef.current?.focus({ preventScroll: true });
  }, []);
  const turnFaceUp = useCallback((): void => {
    flushSync(() => {
      setOpen(false);
    });
    frontRef.current?.focus({ preventScroll: true });
  }, []);
  const focusBack = useCallback((): void => {
    backRef.current?.focus({ preventScroll: true });
  }, []);
  const hideStats = useCallback((): void => {
    setOpen(false);
  }, []);
  let fighting: FightInProgress | undefined;
  if (fight?.monster.id === monster.id) {
    fighting = fight;
  }
  const flee = useFlee(fighting, focusBack);
  let fightMonster: (() => void) | undefined;
  if (choose !== undefined) {
    fightMonster = (): void => {
      choose(monster.id, hideStats);
    };
  }
  return (
    <li data-tarot="slot">
      <div
        data-fighting={fighting !== undefined}
        data-open={open}
        data-tarot="card"
      >
        <div data-tarot="inner">
          <div data-tarot="front">
            <button
              aria-controls={backId}
              aria-expanded={open}
              aria-label={FIGHTS_COPY.turnOver(monster.name)}
              data-tarot="turn"
              inert={open}
              onClick={turnOver}
              ref={frontRef}
              type="button"
            />
            <CardNumeral circle={monster.circle} />
            <span aria-hidden="true" data-tarot="art">
              <span data-tarot="figure">
                <MonsterArt monster={monster} />
              </span>
            </span>
            <h2 data-tarot="name">{monster.name}</h2>
            {fighting !== undefined && <FightStatus fight={fighting} />}
          </div>
          <div data-tarot="back" id={backId} inert={open === false}>
            <button
              aria-label={FIGHTS_COPY.turnFaceUp(monster.name)}
              data-tarot="turn"
              onClick={turnFaceUp}
              ref={backRef}
              type="button"
            />
            <div data-tarot="sheet">
              <p aria-hidden="true" data-tarot="back-name">
                {monster.name}
              </p>
              <dl data-tarot="stats">
                <div>
                  <dt>{FIGHTS_COPY.hitPointsLabel}</dt>
                  <dd>{formatCount(monster.hitPoints)}</dd>
                </div>
                <div>
                  <dt>{FIGHTS_COPY.weakAgainstLabel}</dt>
                  <dd>{FIGHTS_COPY.weakness(monster)}</dd>
                </div>
                <MonsterAttackStat monster={monster} />
              </dl>
              {slayings !== undefined && (
                <p data-tarot="slain">{FIGHTS_COPY.slain(slayings.count)}</p>
              )}
              <CardAction
                busy={busy}
                fight={fight}
                fightMonster={fightMonster}
                flee={flee}
                monster={monster}
                reason={reason}
              />
            </div>
          </div>
        </div>
      </div>
    </li>
  );
}

// A circle the user hasn't reached: a chained card that doesn't turn over.
function LockedCard({ circle }: { readonly circle: number }): JSX.Element {
  return (
    <li data-tarot="slot">
      <div data-locked="true" data-tarot="card">
        <div data-tarot="inner">
          <div data-tarot="front">
            <span aria-hidden="true" data-tarot="numeral">
              {FIGHTS_COPY.circleNumeral(circle)}
            </span>
            <span aria-hidden="true" data-tarot="vault">
              <span data-tarot="chain-rising" />
              <span data-tarot="chain-falling" />
              <span data-tarot="padlock">
                <LockKeyhole strokeWidth={1.6} />
              </span>
            </span>
            <h2 data-tarot="name">{FIGHTS_COPY.locked}</h2>
            <p data-tarot="unlock">
              <LockKeyhole aria-hidden="true" />
              {FIGHTS_COPY.circle(circle)}
            </p>
          </div>
        </div>
      </div>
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
    (monster, turnFaceUp) => {
      start(
        { kind: "start", monster },
        {
          keep: () => {
            turnFaceUp();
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
            className="wrap-anywhere min-w-(--target-size) font-semibold"
            href="/"
            ref={focusFightLink}
          >
            {FIGHTS_COPY.fightOnHome}
          </TextLink>
        </Notice>
      )}
      <div data-tarot="mat">
        <span aria-hidden="true" data-tarot="corner" />
        <span aria-hidden="true" data-tarot="corner" />
        <span aria-hidden="true" data-tarot="corner" />
        <span aria-hidden="true" data-tarot="corner" />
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
      </div>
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
