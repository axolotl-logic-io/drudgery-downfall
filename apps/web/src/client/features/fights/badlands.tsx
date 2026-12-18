"use client";

import { LockKeyhole, Swords } from "lucide-react";
import {
  type JSX,
  useCallback,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { changeFightAction } from "@/actions/fights/fight-actions.ts";
import { FightBlockers } from "@/client/features/fights/fight-blockers.tsx";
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
import { formatAmount, formatCount } from "@/shared/presentation/copy/count.ts";
import { FIGHTS_COPY } from "@/shared/presentation/copy/fights.ts";
import type { BadlandsView } from "@/shared/presentation/fights/badlands-view.ts";
import { MonsterArt } from "@/shared/presentation/fights/monster-art.tsx";
import {
  MonsterAttackStat,
  MonsterBadgeDrawing,
  MonsterMedallion,
} from "@/shared/presentation/fights/monster-details.tsx";
import { Notice } from "@/shared/presentation/ui/form-message.tsx";
import { HealthMeter } from "@/shared/presentation/ui/health-meter.tsx";
import { WorkspaceContent } from "@/shared/presentation/ui/page-workspace.tsx";
import { TextLink } from "@/shared/presentation/ui/typography.tsx";

// Starts a fight with a monster, and turns its card face up once the fight
// has started.
type Choose = (monster: MonsterId, turnFaceUp: () => void) => void;

// The card's classes. Each face is one cell of the card's grid, and takes its
// paper and ink from its card's state.
const CARD_CLASS = "relative w-full max-w-60";
const FACE_CLASS =
  "relative col-start-1 row-start-1 flex flex-col rounded-(--tarot-radius) border border-(--tarot-edge) pt-4.5 px-4.25 pb-3.75";
// The turn button covers its face and stacks above the face's decorative
// parts, so a click or tap on them turns the card, as it did before.
const TURN_CLASS =
  "absolute inset-0 z-10 cursor-pointer rounded-(--tarot-radius) bg-transparent";
const BADGE_CLASS = "flex items-center gap-2 pt-0.5 px-3.5";
const WINDOW_CLASS =
  "relative mx-0.75 my-2.5 flex-1 min-h-0 overflow-clip rounded-t-full rounded-b-(--tarot-arch-foot)";
const TITLE_CLASS =
  "font-(family-name:--tarot-title-font) font-(weight:--display-weight) leading-(--tarot-title-leading) tracking-(--tarot-title-tracking) text-center uppercase wrap-anywhere";
// The actions stack above the turn button, so their buttons take their own
// clicks and taps.
const ACTIONS_CLASS =
  "relative z-20 flex flex-col gap-1 mt-auto pt-1.5 pb-0.75";
const NOTE_CLASS =
  "px-1.5 pt-1.5 pb-1 border-bs border-(--tarot-rule) font-body text-(length:--tarot-note-size) italic leading-(--tarot-note-leading) text-center text-tarot-faded";
const STATS_CLASS =
  "mt-0.75 grid gap-1.5 [&_dt]:mb-0.75 [&_dt]:font-(family-name:--tarot-label-font) [&_dt]:text-(length:--tarot-stat-label-size) [&_dt]:font-semibold [&_dt]:leading-none [&_dt]:tracking-(--tarot-label-tracking) [&_dt]:text-tarot-label [&_dt]:uppercase [&_dd]:font-body [&_dd]:text-(length:--tarot-body-size) [&_dd]:leading-(--tarot-body-leading) [&_dd]:text-tarot-ink [&_dd]:wrap-anywhere";

function CardBadge({
  badge,
}: {
  readonly badge: Monster["badge"];
}): JSX.Element {
  return (
    <span
      aria-hidden="true"
      className={`${BADGE_CLASS} text-tarot-badge`}
      data-tarot="badge"
    >
      <MonsterBadgeDrawing badge={badge} className="size-8 shrink-0" />
    </span>
  );
}

// The wax seal, label and meter of the monster the user is fighting.
function FightStatus({
  fight: { monster, hitPointsLeft },
}: {
  readonly fight: FightInProgress;
}): JSX.Element {
  return (
    <>
      <span
        aria-hidden="true"
        className="absolute end-1.75 top-1.75 z-2 grid size-(--tarot-seal-size) -rotate-10 place-items-center rounded-full text-(--tarot-wax-ink)"
        data-tarot="seal"
      >
        <Swords className="size-5" />
      </span>
      <div className="px-1.25 pt-1.75">
        <span className="font-(family-name:--tarot-label-font) text-(length:--tarot-label-size) mb-1.5 block text-center font-semibold text-tarot-blood-ink uppercase leading-none tracking-(--tarot-label-tracking)">
          {FIGHTS_COPY.fightingLabel}
        </span>
        <HealthMeter
          aria-label={FIGHTS_COPY.meter(monster)}
          max={monster.hitPoints}
          min={0}
          value={hitPointsLeft}
          variant="tarot"
        />
        <span className="text-(length:--tarot-body-size) mt-1 flex justify-between gap-1.5 font-body text-tarot-faded leading-(--tarot-body-leading)">
          <span>{FIGHTS_COPY.hitPointsLabel}</span>
          <span>
            <strong className="font-bold text-tarot-ink">
              {formatAmount(hitPointsLeft)}
            </strong>{" "}
            {FIGHTS_COPY.outOf(monster.hitPoints)}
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
      <div className={ACTIONS_CLASS}>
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
      <p className={`${NOTE_CLASS} mt-auto`}>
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
    <div className={ACTIONS_CLASS}>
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
  const focusAfterTurnRef = useRef(false);
  // The hidden face is inert, so the other face's button can take focus
  // only once React has turned the card.
  useLayoutEffect(() => {
    if (focusAfterTurnRef.current === false) {
      return;
    }
    focusAfterTurnRef.current = false;
    let face = frontRef;
    if (open === true) {
      face = backRef;
    }
    face.current?.focus({ preventScroll: true });
  }, [open]);
  const turnCard = useCallback((): void => {
    focusAfterTurnRef.current = true;
    setOpen(open === false);
  }, [open]);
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
    <li className="flex justify-center">
      <div
        className={`${CARD_CLASS} hover-capable:hover:-translate-y-0.75`}
        data-fighting={fighting !== undefined}
        data-open={open}
        data-tarot="card"
      >
        <div className="transform-3d grid aspect-5/7" data-tarot="inner">
          <div
            className={`${FACE_CLASS} bg-tarot-paper text-tarot-ink`}
            data-tarot="front"
          >
            <button
              aria-controls={backId}
              aria-expanded={open}
              aria-label={FIGHTS_COPY.turnOver(monster.name)}
              className={TURN_CLASS}
              inert={open}
              onClick={turnCard}
              ref={frontRef}
              type="button"
            />
            <CardBadge badge={monster.badge} />
            <span
              aria-hidden="true"
              className={`${WINDOW_CLASS} grid border border-(--tarot-bronze) bg-tarot-paper px-(--tarot-window-pad-x) pt-(--tarot-window-pad-top) pb-(--tarot-window-pad-bottom) text-tarot-art-ink`}
              data-tarot="art"
            >
              <span className="block min-h-0" data-tarot="figure">
                <MonsterArt monster={monster} />
              </span>
            </span>
            <h2
              className={`${TITLE_CLASS} text-(length:--tarot-title-size) px-1.5 text-tarot-title`}
            >
              {monster.name}
            </h2>
            {fighting !== undefined && <FightStatus fight={fighting} />}
          </div>
          <div
            className={`${FACE_CLASS} bg-tarot-paper text-tarot-ink`}
            data-tarot="back"
            id={backId}
            inert={open === false}
          >
            <button
              aria-label={FIGHTS_COPY.turnFaceUp(monster.name)}
              className={TURN_CLASS}
              onClick={turnCard}
              ref={backRef}
              type="button"
            />
            <div className="flex flex-1 flex-col px-0.75 pt-1.25">
              <p
                aria-hidden="true"
                className={`${TITLE_CLASS} text-(length:--tarot-back-title-size) text-tarot-title`}
                data-tarot="back-name"
              >
                {monster.name}
              </p>
              <dl className={STATS_CLASS}>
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
                <p className="text-(length:--tarot-note-size) mt-1.75 font-body text-tarot-faded italic leading-(--tarot-note-leading)">
                  {FIGHTS_COPY.slain(slayings.count)}
                </p>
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
    <li className="flex justify-center">
      <div className={CARD_CLASS} data-locked="true" data-tarot="card">
        <div className="transform-3d grid aspect-5/7" data-tarot="inner">
          <div
            className={`${FACE_CLASS} bg-tarot-locked-paper text-tarot-faded`}
            data-tarot="front"
          >
            <span
              aria-hidden="true"
              className={`${BADGE_CLASS} text-tarot-locked-badge`}
              data-tarot="badge"
            >
              <span className="grid size-8 shrink-0 place-items-center font-display font-semibold text-2xl">
                {FIGHTS_COPY.lockedBadge}
              </span>
            </span>
            <span
              aria-hidden="true"
              className={`${WINDOW_CLASS} grid place-items-center border border-(--tarot-gold-deep)`}
              data-tarot="vault"
            >
              <span
                className="absolute inset-x-(--tarot-chain-inset) top-1/2 -mt-1.75 h-3.5 -rotate-52 opacity-(--tarot-chain-opacity)"
                data-tarot="chain"
              />
              <span
                className="absolute inset-x-(--tarot-chain-inset) top-1/2 -mt-1.75 h-3.5 rotate-52 opacity-(--tarot-chain-opacity)"
                data-tarot="chain"
              />
              <span
                className="relative grid size-(--tarot-padlock-size) place-items-center rounded-full border border-(--tarot-bronze) text-tarot-gold"
                data-tarot="padlock"
              >
                <LockKeyhole className="size-7" strokeWidth={1.6} />
              </span>
            </span>
            <h2
              className={`${TITLE_CLASS} text-(length:--tarot-title-size) px-1.5 text-tarot-faded`}
            >
              {FIGHTS_COPY.locked}
            </h2>
            <p className="text-(length:--tarot-unlock-size) mt-1 flex items-center justify-center gap-1.25 font-body text-tarot-faded lining-nums leading-(--tarot-body-leading)">
              <LockKeyhole aria-hidden="true" className="size-3" />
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
      <ul
        aria-label={FIGHTS_COPY.monstersLabel}
        className="grid grid-cols-badlands-monsters gap-x-4 gap-y-6"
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
