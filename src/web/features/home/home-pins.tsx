"use client";

import { useTranslations } from "next-intl";
import type { ComponentProps, JSX } from "react";
import { changeHomePinAction } from "@/actions/features/home/home-pin-actions.ts";
import { HOME_WIDGET, type HomePin, type HomeWidget } from "@/domain/features/home/home-pins.ts";
import type { Icon } from "@/web/base/icon.tsx";
import { WidgetPins, type WidgetView } from "@/web/features/pins/widget-pins.tsx";

const ICONS: Readonly<Record<HomeWidget, ComponentProps<typeof Icon>["name"]>> = {
  vitals: "heart",
  fight: "swords",
  goals: "goal",
  recurring: "repeat",
  consistency: "chart",
  inbox: "list-task",
};

function HomePins({
  savedPins,
  widgets,
}: {
  readonly savedPins: readonly HomePin[];
  readonly widgets: Readonly<Record<HomeWidget, WidgetView>>;
}): JSX.Element {
  const t = useTranslations();
  return (
    <WidgetPins
      page="home"
      savedPins={savedPins}
      changePin={changeHomePinAction}
      failed={t("home.pinFailed")}
      widgets={HOME_WIDGET.options.map((id) => ({
        id,
        name: t(`home.widgets.${id}.name`),
        icon: ICONS[id],
        type: t(`home.widgets.${id}.type`),
        shows: t(`home.widgets.${id}.shows`),
        isFlush: id === "fight",
        ...widgets[id],
      }))}
    />
  );
}

export { HomePins };
