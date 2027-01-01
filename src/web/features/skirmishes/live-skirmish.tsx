"use client";

import { useTranslations } from "next-intl";
import type { JSX } from "react";
import { changeSkirmishPinAction } from "@/actions/features/skirmishes/skirmish-pin-actions.ts";
import type { TimeZone } from "@/domain/features/accounts/time-zone.ts";
import type { Activity } from "@/domain/features/health/health.ts";
import {
  SKIRMISH_WIDGET,
  type SkirmishPin,
  type SkirmishWidget,
} from "@/domain/features/skirmishes/skirmish-pins.ts";
import type { SkirmishView, SkirmishViewer } from "@/shared/features/skirmishes/skirmish-view.ts";
import { PageWorkspace } from "@/web/base/page-workspace.tsx";
import { MonsterArtCredit } from "@/web/features/fights/monster-art-credit.tsx";
import { vitalsWidget } from "@/web/features/health/vitals-widget.tsx";
import { type Widget, WidgetPins } from "@/web/features/pins/widget-pins.tsx";
import { BattleLog } from "@/web/features/skirmishes/battle-log.tsx";
import { Fighters } from "@/web/features/skirmishes/fighters.tsx";
import { HostControls } from "@/web/features/skirmishes/host-controls.tsx";
import { Invite } from "@/web/features/skirmishes/invite.tsx";
import { SkirmishBand } from "@/web/features/skirmishes/skirmish-band.tsx";
import { SkirmishMonster } from "@/web/features/skirmishes/skirmish-monster.tsx";
import { useOwnSkirmish } from "@/web/features/skirmishes/use-live-skirmish.ts";

/** The page of someone who fights in a skirmish that is still under way. */
function LiveSkirmish({
  initial,
  viewer,
  activity: { experience, health, potions },
  savedPins,
  tasks,
  timeZone,
}: {
  readonly initial: SkirmishView;
  readonly viewer: SkirmishViewer;
  readonly activity: Pick<Activity, "experience" | "health" | "potions">;
  readonly savedPins: readonly SkirmishPin[];
  readonly tasks: Widget;
  readonly timeZone: TimeZone;
}): JSX.Element {
  const t = useTranslations();
  const { fighter: own, isHost } = viewer;
  const view = useOwnSkirmish(initial, own);
  const ownHealth = view.fighters.find(({ id }) => id === own)?.health ?? health;
  function wordsOf(
    id: Exclude<SkirmishWidget, "tasks" | "vitals">,
  ): Pick<Widget, "name" | "shows" | "type"> {
    return {
      name: t(`skirmish.widgets.${id}.name`),
      type: t(`skirmish.widgets.${id}.type`),
      shows: t(`skirmish.widgets.${id}.shows`),
    };
  }
  const widgets: Readonly<Record<SkirmishWidget, Widget>> = {
    monster: {
      ...wordsOf("monster"),
      icon: "swords",
      isFlush: true,
      body: <SkirmishMonster view={view} />,
    },
    tasks,
    fighters: {
      ...wordsOf("fighters"),
      icon: "people",
      body: <Fighters own={own} potions={potions} view={view} />,
      detail: t("skirmish.people", { count: view.fighters.length }),
    },
    log: {
      ...wordsOf("log"),
      icon: "scroll",
      body: <BattleLog own={own} timeZone={timeZone} view={view} />,
    },
    vitals: vitalsWidget(t, { experience, health: ownHealth, potions }),
    invite: { ...wordsOf("invite"), icon: "link", body: <Invite code={view.code} /> },
    host: { ...wordsOf("host"), icon: "crown", body: <HostControls view={view} viewer={viewer} /> },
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
          .map((id) => ({ id, ...widgets[id] }))}
      />
      <MonsterArtCredit />
    </PageWorkspace>
  );
}

export { LiveSkirmish };
