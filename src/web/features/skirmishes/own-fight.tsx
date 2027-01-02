"use client";

import type { JSX } from "react";
import type { TimeZone } from "@/domain/features/accounts/time-zone.ts";
import type { Activity } from "@/domain/features/health/health.ts";
import type { SkirmishView, SkirmishViewer } from "@/shared/features/skirmishes/skirmish-view.ts";
import { PageWorkspace } from "@/web/base/page-workspace.tsx";
import { MonsterArtCredit } from "@/web/features/fights/monster-art-credit.tsx";
import { BattleLog } from "@/web/features/skirmishes/battle-log.tsx";
import { FightPanel } from "@/web/features/skirmishes/fight-panel.tsx";
import { Fighters } from "@/web/features/skirmishes/fighters.tsx";
import { HostControls } from "@/web/features/skirmishes/host-controls.tsx";
import { SkirmishBand } from "@/web/features/skirmishes/skirmish-band.tsx";
import { SkirmishMonster } from "@/web/features/skirmishes/skirmish-monster.tsx";
import { useOwnSkirmish } from "@/web/features/skirmishes/use-live-skirmish.ts";
import { PanelTimer } from "@/web/features/timer/panel-timer.tsx";

/**
 * The fight that the user is in. The band has the time left, who hosts, and the ways in and out.
 * Below it are the monster, the fighters and what has happened. The side panel has the timer, and
 * the host's controls for a host.
 */
function OwnFight({
  skirmish: { view: initial, viewer },
  activity: { health, potions },
  timeZone,
}: {
  readonly skirmish: { readonly view: SkirmishView; readonly viewer: SkirmishViewer };
  readonly activity: Pick<Activity, "health" | "potions">;
  readonly timeZone: TimeZone;
}): JSX.Element {
  const { fighter: own, isHost } = viewer;
  const view = useOwnSkirmish(initial, own);
  const isDead = (view.fighters.find(({ id }) => id === own)?.health ?? health) === 0;
  return (
    <FightPanel
      host={isHost ? <HostControls view={view} viewer={viewer} /> : undefined}
      timer={<PanelTimer />}
    >
      <PageWorkspace>
        <SkirmishBand isDead={isDead} view={view} viewer={viewer} />
        <div className="mx-auto flex w-full max-w-3xl flex-col gap-9">
          <SkirmishMonster isDead={isDead} view={view} />
          <Fighters own={own} potions={potions} view={view} />
          <BattleLog own={own} timeZone={timeZone} view={view} />
          <MonsterArtCredit />
        </div>
      </PageWorkspace>
    </FightPanel>
  );
}

export { OwnFight };
