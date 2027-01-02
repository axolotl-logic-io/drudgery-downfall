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
import { Heading } from "@/web/base/typography.tsx";
import { FleeButton } from "@/web/features/skirmishes/flee-button.tsx";
import { InviteDialog } from "@/web/features/skirmishes/invite.tsx";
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

/** What the band says under its heading. It doesn't ask for work that does nothing. */
function bandSentence(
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
function BandStatus({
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
    <>
      {mode === "live" && (
        <p
          aria-label={t("timer.remainingLabel")}
          className={mergeClasses(
            "min-w-28 font-display text-skirmish-countdown-phone tabular-nums lg:min-w-36 lg:text-skirmish-countdown",
            phase === "break" ? "text-health" : "text-gold",
          )}
          role="timer"
        >
          {time && formatRemaining(time.remainingMs)}
        </p>
      )}
      <div className="min-w-0 flex-1 basis-48">
        <Heading className="text-primary" id={headingId} ref={headingRef} tabIndex={-1}>
          {mode === "live"
            ? t("skirmish.phaseRound", { phase, round: time?.round ?? round ?? 1 })
            : t("fights.modes.correspondence.name")}
        </Heading>
        <p>{bandSentence(t, { monster, mode, phase, isDead })}</p>
      </div>
      {time !== undefined && <PhaseAnnouncement phase={time} />}
    </>
  );
}

/** What happens next in the fight, who hosts it, and the ways in and out. */
function SkirmishBand({
  view,
  viewer: { skirmish: id, isHost },
  isDead,
}: {
  readonly view: SkirmishView;
  readonly viewer: SkirmishViewer;
  /** Whether the reader is dead, so that their work does nothing. */
  readonly isDead: boolean;
}): JSX.Element {
  const t = useTranslations();
  const headingId = useId();
  const { code, monster, host, fighters, hitPointsLeft } = view;
  const mode = fightMode(view);
  const fighterCount = fighters.length;
  const skirmish = { id, code, monster, mode, hitPointsLeft, isHost, fighterCount };
  const { busy, flee, headingRef } = useSkirmishFlee(skirmish);
  const isBreak = useSkirmishRound(view)?.kind === "break";
  return (
    <section
      aria-labelledby={headingId}
      className={mergeClasses(
        "mt-page-start flex flex-wrap items-center gap-x-7 gap-y-2.5 py-2.5 lg:py-3",
        isBreak ? "skirmish-band-monster-surface" : "skirmish-band-sidebar-surface",
      )}
    >
      <BandStatus headingId={headingId} headingRef={headingRef} isDead={isDead} view={view} />
      <p className="text-muted max-lg:hidden">
        {isHost && t("skirmish.youHost")}
        {!isHost && host !== undefined && t("skirmish.hostedBy", { host: host.name })}
      </p>
      <div className="flex gap-2 max-sm:w-full max-sm:*:flex-1">
        <InviteDialog code={code} />
        <FleeButton busy={busy} onFlee={flee} skirmish={skirmish} />
      </div>
    </section>
  );
}

export { SkirmishBand };
