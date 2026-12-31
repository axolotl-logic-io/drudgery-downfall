"use client";

import { useTranslations } from "next-intl";
import type { ComponentProps, JSX } from "react";
import { changeSkirmishPinAction } from "@/actions/features/skirmishes/skirmish-pin-actions.ts";
import type { Activity } from "@/domain/features/health/health.ts";
import {
  SKIRMISH_WIDGET,
  type SkirmishPin,
  type SkirmishWidget,
} from "@/domain/features/skirmishes/skirmish-pins.ts";
import type { SkirmishView, SkirmishViewer } from "@/shared/features/skirmishes/skirmish-view.ts";
import type { Icon } from "@/web/base/icon.tsx";
import { PageWorkspace } from "@/web/base/page-workspace.tsx";
import { MonsterArtCredit } from "@/web/features/fights/monster-art-credit.tsx";
import { WidgetPins, type WidgetView } from "@/web/features/pins/widget-pins.tsx";
import { OwnPotions } from "@/web/features/potions/own-potions.tsx";
import { BattleLog } from "@/web/features/skirmishes/battle-log.tsx";
import { Fighters } from "@/web/features/skirmishes/fighters.tsx";
import { HostControls } from "@/web/features/skirmishes/host-controls.tsx";
import { Invite } from "@/web/features/skirmishes/invite.tsx";
import { SkirmishBand } from "@/web/features/skirmishes/skirmish-band.tsx";
import { SkirmishMonster } from "@/web/features/skirmishes/skirmish-monster.tsx";
import { useOwnSkirmish } from "@/web/features/skirmishes/use-live-skirmish.ts";

const ICONS: Readonly<Record<SkirmishWidget, ComponentProps<typeof Icon>["name"]>> = {
  monster: "swords",
  tasks: "list-task",
  fighters: "people",
  log: "scroll",
  vitals: "heart",
  invite: "link",
  host: "crown",
};

/** The page of someone who fights in a skirmish that is still under way. */
function LiveSkirmish({
  initial,
  viewer,
  activity: { health, potions },
  savedPins,
  tasks,
}: {
  readonly initial: SkirmishView;
  readonly viewer: SkirmishViewer;
  readonly activity: Pick<Activity, "health" | "potions">;
  readonly savedPins: readonly SkirmishPin[];
  readonly tasks: WidgetView;
}): JSX.Element {
  const t = useTranslations();
  const { fighter: own, isHost } = viewer;
  const view = useOwnSkirmish(initial, own);
  const ownHealth = view.fighters.find(({ id }) => id === own)?.health ?? health;
  const widgets: Readonly<Record<SkirmishWidget, WidgetView>> = {
    monster: { body: <SkirmishMonster view={view} /> },
    tasks,
    fighters: {
      body: <Fighters own={own} potions={potions} view={view} />,
      detail: t("skirmish.people", { count: view.fighters.length }),
    },
    log: { body: <BattleLog own={own} view={view} /> },
    vitals: { body: <OwnPotions health={ownHealth} potions={potions} /> },
    invite: { body: <Invite code={view.code} /> },
    host: { body: <HostControls view={view} viewer={viewer} /> },
  };
  function isOffered({ id }: Pick<SkirmishPin, "id">): boolean {
    return id !== "host" || isHost;
  }
  return (
    <PageWorkspace>
      <SkirmishBand view={view} viewer={viewer} />
      <WidgetPins
        page="skirmish"
        savedPins={savedPins.filter(isOffered)}
        changePin={changeSkirmishPinAction}
        failed={t("skirmish.pinFailed")}
        widgets={SKIRMISH_WIDGET.options
          .filter((id) => isOffered({ id }))
          .map((id) => ({
            id,
            name: t(`skirmish.widgets.${id}.name`),
            icon: ICONS[id],
            type: t(`skirmish.widgets.${id}.type`),
            shows: t(`skirmish.widgets.${id}.shows`),
            isFlush: id === "monster",
            ...widgets[id],
          }))}
      />
      <MonsterArtCredit />
    </PageWorkspace>
  );
}

export { LiveSkirmish };
