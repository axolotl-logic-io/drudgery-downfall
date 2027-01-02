"use client";

import { useTranslations } from "next-intl";
import { type JSX, type Ref, useId } from "react";
import type { Monster } from "@/domain/features/fights/monsters.ts";
import type { Translate } from "@/i18n/translate.ts";
import type { FightMode } from "@/shared/constants/fights.ts";
import {
  fightMode,
  type SkirmishView,
  type SkirmishViewer,
} from "@/shared/features/skirmishes/skirmish-view.ts";
import { mergeClasses } from "@/web/base/merge-classes.ts";
import { Panel } from "@/web/base/panel.tsx";
import { Heading } from "@/web/base/typography.tsx";
import { FleeButton } from "@/web/features/skirmishes/flee-button.tsx";
import { InviteDialog } from "@/web/features/skirmishes/invite.tsx";
import { SkirmishMonster, SkirmishStats } from "@/web/features/skirmishes/skirmish-monster.tsx";
import { useSkirmishRound } from "@/web/features/skirmishes/use-live-skirmish.ts";
import { useSkirmishFlee } from "@/web/features/skirmishes/use-skirmish-flee.ts";
import { formatRemaining } from "@/web/features/timer/countdown.ts";
import { PhaseAnnouncement } from "@/web/features/timer/timer-display.tsx";

interface Moment {
  readonly monster: Pick<Monster, "name" | "attack" | "weakness">;
  readonly mode: FightMode;
  /** The phase of a live fight. */
  readonly phase: "work" | "break";
  /** Whether the reader is dead, so that their work does nothing. */
  readonly isDead: boolean;
}

/** What the fight's panel says under its heading. It doesn't ask for work that does nothing. */
function momentSentence(
  t: Translate,
  { monster: { name, attack, weakness }, mode, phase, isDead }: Moment,
): string {
  if (mode === "correspondence") {
    return t(isDead ? "skirmish.attackAtMidnight" : "skirmish.midnightGoal", { monster: name });
  }
  if (phase === "work") {
    if (isDead) {
      return t("skirmish.attackAfterBreak", { monster: name, attack });
    }
    if (weakness === "essay-words") {
      return t("skirmish.writeGoal", { monster: name });
    }
  }
  return t("skirmish.phaseGoal", { phase, monster: name, attack });
}

/** What happens next: the phase of a live fight, or the next midnight. */
function SkirmishMoment({
  view,
  isDead,
  headingId,
  headingRef,
}: {
  readonly view: SkirmishView;
  readonly isDead: boolean;
  readonly headingId: string;
  readonly headingRef: Ref<HTMLHeadingElement>;
}): JSX.Element {
  const t = useTranslations();
  const time = useSkirmishRound(view);
  const { monster, round } = view;
  const mode = fightMode(view);
  const phase = time?.kind ?? "work";
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5 @fight-columns:flex-col @fight-columns:text-center">
      {mode === "live" && (
        <p
          aria-label={t("timer.remainingLabel")}
          className={mergeClasses(
            "min-h-lh font-display text-skirmish-countdown-phone tabular-nums @fight-columns:text-skirmish-countdown",
            phase === "break" ? "text-health" : "text-gold",
          )}
          role="timer"
        >
          {time && formatRemaining(time.remainingMs)}
        </p>
      )}
      <Heading className="text-primary" id={headingId} ref={headingRef} tabIndex={-1}>
        {mode === "live"
          ? t("skirmish.phaseRound", { phase, round: time?.round ?? round ?? 1 })
          : t("fights.modes.correspondence.name")}
      </Heading>
      <p className="w-full">{momentSentence(t, { monster, mode, phase, isDead })}</p>
      {time !== undefined && <PhaseAnnouncement phase={time} />}
    </div>
  );
}

/** What happens next in the fight, its monster, and the ways in and out. */
function SkirmishSummary({
  view,
  viewer: { skirmish: id, isHost },
  isDead,
}: {
  readonly view: SkirmishView;
  readonly viewer: SkirmishViewer;
  /** Whether the reader is dead, so that their work does nothing. */
  readonly isDead: boolean;
}): JSX.Element {
  const headingId = useId();
  const { code, monster, host, fighters, hitPointsLeft } = view;
  const mode = fightMode(view);
  const fighterCount = fighters.length;
  const skirmish = { id, code, monster, mode, hitPointsLeft, isHost, fighterCount };
  const { busy, flee, headingRef } = useSkirmishFlee(skirmish);
  return (
    <Panel
      aria-labelledby={headingId}
      as="section"
      className="flex flex-col gap-4 p-4 sm:p-4 @fight-columns:w-72 @fight-columns:shrink-0 @fight-columns:gap-5 @fight-columns:px-5 @fight-columns:py-6"
    >
      <SkirmishMoment headingId={headingId} headingRef={headingRef} isDead={isDead} view={view} />
      <SkirmishMonster view={view} />
      <SkirmishStats hostName={isHost ? undefined : host?.name} isDead={isDead} view={view} />
      <div className="flex gap-2.5 *:flex-1">
        <InviteDialog code={code} />
        <FleeButton busy={busy} onFlee={flee} skirmish={skirmish} />
      </div>
    </Panel>
  );
}

export { SkirmishSummary };
