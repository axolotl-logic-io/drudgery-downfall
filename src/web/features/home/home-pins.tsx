"use client";

import { useTranslations } from "next-intl";
import type { JSX, ReactNode } from "react";
import { changeHomePinAction } from "@/actions/features/home/home-pin-actions.ts";
import { HOME_WIDGET, type HomePin, type HomeWidget } from "@/domain/features/home/home-pins.ts";
import { Notice } from "@/web/base/form-message.tsx";
import { NoActiveGoals } from "@/web/features/goals/no-active-goals.tsx";
import { type Widget, WidgetPins } from "@/web/features/pins/widget-pins.tsx";

function HomePins({
  savedPins,
  hasGoals,
  widgets,
}: {
  readonly savedPins: readonly HomePin[];
  /** Whether the person has an active goal. */
  readonly hasGoals: boolean;
  readonly widgets: Readonly<Record<HomeWidget, Widget>>;
}): JSX.Element {
  const t = useTranslations();
  return (
    <WidgetPins
      page="home"
      savedPins={savedPins}
      changePin={changeHomePinAction}
      failed={t("home.pinFailed")}
      notice={(pinned): ReactNode =>
        // The Menu says this itself.
        !(hasGoals || pinned.has("inbox")) && (
          <Notice>
            <NoActiveGoals />
          </Notice>
        )
      }
      widgets={HOME_WIDGET.options.map((id) => ({ id, ...widgets[id] }))}
    />
  );
}

export { HomePins };
