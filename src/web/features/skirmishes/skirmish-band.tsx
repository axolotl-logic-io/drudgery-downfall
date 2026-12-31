"use client";

import { useTranslations } from "next-intl";
import type { JSX } from "react";
import type { SkirmishView, SkirmishViewer } from "@/shared/features/skirmishes/skirmish-view.ts";
import { mergeClasses } from "@/web/base/merge-classes.ts";
import { Heading } from "@/web/base/typography.tsx";
import { FleeButton } from "@/web/features/skirmishes/flee-button.tsx";
import { InviteDialog } from "@/web/features/skirmishes/invite.tsx";
import { useSkirmishRound } from "@/web/features/skirmishes/use-live-skirmish.ts";
import { useSkirmishFlee } from "@/web/features/skirmishes/use-skirmish-flee.ts";
import { formatRemaining } from "@/web/features/timer/countdown.ts";
import { PhaseAnnouncement } from "@/web/features/timer/timer-display.tsx";

/** The skirmish's timer and its way out, which stay in view above the widgets. */
function SkirmishBand({
  view,
  viewer: { skirmish: id, isHost },
}: {
  readonly view: SkirmishView;
  readonly viewer: SkirmishViewer;
}): JSX.Element {
  const t = useTranslations();
  const time = useSkirmishRound(view);
  const { code, monster, host, fighters, hitPointsLeft } = view;
  const skirmish = { id, code, monster, hitPointsLeft, isHost, fighterCount: fighters.length };
  const { busy, flee, headingRef } = useSkirmishFlee(skirmish);
  const phase = time?.kind ?? "work";
  const isBreak = phase === "break";
  return (
    <section
      aria-labelledby="skirmish-phase"
      className={mergeClasses(
        "sticky top-(--page-header-height) z-10 mt-page-start flex flex-wrap items-center gap-x-7 gap-y-2.5 py-2.5 lg:py-3",
        isBreak ? "skirmish-band-monster-surface" : "skirmish-band-sidebar-surface",
      )}
    >
      <p
        aria-label={t("timer.remainingLabel")}
        className={mergeClasses(
          "min-w-28 font-display text-skirmish-countdown-phone tabular-nums lg:min-w-36 lg:text-skirmish-countdown",
          isBreak ? "text-health" : "text-experience",
        )}
        role="timer"
      >
        {time && formatRemaining(time.remainingMs)}
      </p>
      <div className="min-w-0 flex-1 basis-48">
        <Heading className="text-primary" id="skirmish-phase" ref={headingRef} tabIndex={-1}>
          {t("skirmish.phaseRound", { phase, round: time?.round ?? view.round })}
        </Heading>
        <p>
          {t("skirmish.phaseGoal", {
            phase,
            monster: monster.name,
            attack: monster.skirmish.attack,
          })}
        </p>
      </div>
      <p className="text-muted max-lg:hidden">
        {isHost && t("skirmish.youHost")}
        {!isHost && host !== undefined && t("skirmish.hostedBy", { host: host.nickname })}
      </p>
      <div className="flex gap-2 max-sm:w-full max-sm:*:flex-1">
        <InviteDialog code={code} />
        <FleeButton busy={busy} onFlee={flee} skirmish={skirmish} />
      </div>
      {time !== undefined && <PhaseAnnouncement phase={time} />}
    </section>
  );
}

export { SkirmishBand };
