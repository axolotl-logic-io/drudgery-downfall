"use client";

import { useTranslations } from "next-intl";
import type { JSX } from "react";
import { changeHomePinAction } from "@/actions/features/home/home-pin-actions.ts";
import { HOME_WIDGET, type HomePin, type HomeWidget } from "@/domain/features/home/home-pins.ts";
import { type Widget, WidgetPins } from "@/web/features/pins/widget-pins.tsx";

function HomePins({
  savedPins,
  widgets,
}: {
  readonly savedPins: readonly HomePin[];
  readonly widgets: Readonly<Record<HomeWidget, Widget>>;
}): JSX.Element {
  const t = useTranslations();
  return (
    <WidgetPins
      page="home"
      savedPins={savedPins}
      changePin={changeHomePinAction}
      failed={t("home.pinFailed")}
      widgets={HOME_WIDGET.options.map((id) => ({ id, ...widgets[id] }))}
    />
  );
}

export { HomePins };
