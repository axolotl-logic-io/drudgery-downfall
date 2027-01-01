"use client";

import { useTranslations } from "next-intl";
import type { JSX } from "react";
import { Notice } from "@/web/base/form-message.tsx";
import { Icon } from "@/web/base/icon.tsx";
import { Medallion } from "@/web/base/medallion.tsx";
import { TimerDisplay } from "@/web/features/timer/timer-display.tsx";
import { TimerLayout } from "@/web/features/timer/timer-layout.tsx";
import { usePanelSchedule } from "@/web/features/timer/use-panel-schedule.ts";

function OwnTimer({ renderedAt }: { readonly renderedAt?: number }): JSX.Element {
  const t = useTranslations();
  const schedule = usePanelSchedule();
  return (
    <TimerLayout running={schedule !== undefined}>
      {schedule === undefined && (
        <Notice
          leading={
            <Medallion>
              <Icon
                className="size-full justify-center"
                line="glyph"
                name="hourglass"
                size="panel"
              />
            </Medallion>
          }
        >
          {t("timer.idle", {
            panel: t("timer.openPanel"),
            button: t("timer.start"),
          })}
        </Notice>
      )}
      {schedule !== undefined && <TimerDisplay renderedAt={renderedAt} schedule={schedule} />}
    </TimerLayout>
  );
}

export { OwnTimer };
