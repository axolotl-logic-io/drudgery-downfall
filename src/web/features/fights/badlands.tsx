import type { JSX } from "react";
import type { BadlandsView } from "@/shared/features/fights/badlands-view.ts";
import { PageWorkspace } from "@/web/base/page-workspace.tsx";
import { MonsterArtCredit } from "@/web/features/fights/monster-art-credit.tsx";
import { NoHealthNotice } from "@/web/features/fights/no-health-notice.tsx";
import { SoloMonsters } from "@/web/features/fights/solo-monsters.tsx";
import { CurrentSkirmish } from "@/web/features/skirmishes/current-skirmish.tsx";
import { FindSkirmish } from "@/web/features/skirmishes/find-skirmish.tsx";
import { SkirmishMonsters } from "@/web/features/skirmishes/skirmish-monsters.tsx";

function Badlands({ view }: { readonly view: BadlandsView }): JSX.Element {
  return (
    <PageWorkspace>
      {view.skirmish === undefined ? (
        <FindSkirmish />
      ) : (
        <CurrentSkirmish skirmish={view.skirmish} />
      )}
      {view.needsHealing && <NoHealthNotice />}
      <SkirmishMonsters view={view} />
      <SoloMonsters view={view} />
      <MonsterArtCredit />
    </PageWorkspace>
  );
}

export { Badlands };
