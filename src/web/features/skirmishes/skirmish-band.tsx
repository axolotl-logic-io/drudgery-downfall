"use client";

import { useTranslations } from "next-intl";
import type { JSX, Ref } from "react";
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

/** What happens next: the phase of a live fight, or the next midnight. */
function BandStatus({
  view,
  headingRef,
}: {
  readonly view: SkirmishView;
  readonly headingRef: Ref<HTMLHeadingElement>;
}): JSX.Element {
  const t = useTranslations();
  const time = useSkirmishRound(view);
  const { monster, round } = view;
  const isLive = fightMode(view) === "live";
  const phase = time?.kind ?? "work";
  return (
    <>
      {isLive && (
        <p
          aria-label={t("timer.remainingLabel")}
          className={mergeClasses(
            "min-w-28 font-display text-skirmish-countdown-phone tabular-nums lg:min-w-36 lg:text-skirmish-countdown",
            phase === "break" ? "text-health" : "text-experience",
          )}
          role="timer"
        >
          {time && formatRemaining(time.remainingMs)}
        </p>
      )}
      <div className="min-w-0 flex-1 basis-48">
        <Heading className="text-primary" id="skirmish-phase" ref={headingRef} tabIndex={-1}>
          {isLive
            ? t("skirmish.phaseRound", { phase, round: time?.round ?? round ?? 1 })
            : t("fights.modes.correspondence.name")}
        </Heading>
        <p>
          {isLive
            ? t("skirmish.phaseGoal", { phase, monster: monster.name, attack: monster.attack })
            : t("skirmish.midnightGoal", { monster: monster.name })}
        </p>
      </div>
      {time !== undefined && <PhaseAnnouncement phase={time} />}
    </>
  );
}

/** How the fight goes and the way out of it. A live fight keeps its timer in view. */
function SkirmishBand({
  view,
  viewer: { skirmish: id, isHost },
}: {
  readonly view: SkirmishView;
  readonly viewer: SkirmishViewer;
}): JSX.Element {
  const t = useTranslations();
  const { code, monster, host, fighters, hitPointsLeft } = view;
  const mode = fightMode(view);
  const fighterCount = fighters.length;
  const skirmish = { id, code, monster, mode, hitPointsLeft, isHost, fighterCount };
  const { busy, flee, headingRef } = useSkirmishFlee(skirmish);
  const isBreak = useSkirmishRound(view)?.kind === "break";
  return (
    <section
      aria-labelledby="skirmish-phase"
      className={mergeClasses(
        "mt-page-start flex flex-wrap items-center gap-x-7 gap-y-2.5 py-2.5 lg:py-3",
        mode === "live" && "sticky top-(--page-header-height) z-10",
        isBreak ? "skirmish-band-monster-surface" : "skirmish-band-sidebar-surface",
      )}
    >
      <BandStatus headingRef={headingRef} view={view} />
      <p className="text-muted max-lg:hidden">
        {isHost && t("skirmish.youHost")}
        {!isHost && host !== undefined && t("skirmish.hostedBy", { host: host.nickname })}
      </p>
      <div className="flex gap-2 max-sm:w-full max-sm:*:flex-1">
        <InviteDialog code={code} />
        <FleeButton busy={busy} onFlee={flee} skirmish={skirmish} />
      </div>
    </section>
  );
}

export { SkirmishBand };
