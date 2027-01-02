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
import { SkirmishSummary } from "@/web/features/skirmishes/skirmish-summary.tsx";
import { useOwnSkirmish } from "@/web/features/skirmishes/use-live-skirmish.ts";
import { PanelTimer } from "@/web/features/timer/panel-timer.tsx";

/**
 * The fight that the user is in. A framed panel has the time left, the monster, and the ways in and
 * out. Beside it are the fighters, with what has happened under them. On a narrower page, both lists
 * are below the panel, side by side if they fit. The side panel has the timer, and the host's
 * controls for a host.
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
        <div className="@container">
          <div className="flex flex-col gap-8 @fight-columns:flex-row @fight-columns:items-start @fight-columns:gap-12">
            <SkirmishSummary isDead={isDead} view={view} viewer={viewer} />
            <div className="flex min-w-0 flex-1 flex-col gap-8">
              <div className="grid gap-8 @fight-lists:@max-fight-columns:grid-cols-2 @fight-lists:@max-fight-columns:gap-10">
                <Fighters own={own} potions={potions} view={view} />
                <BattleLog own={own} timeZone={timeZone} view={view} />
              </div>
              <MonsterArtCredit />
            </div>
          </div>
        </div>
      </PageWorkspace>
    </FightPanel>
  );
}

export { OwnFight };
