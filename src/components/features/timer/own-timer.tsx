"use client";

import { useTranslations } from "next-intl";
import type { JSX } from "react";
import { Notice } from "@/components/base/form-message.tsx";
import { Medallion } from "@/components/base/medallion.tsx";
import { TimerDisplay } from "@/components/features/timer/timer-display.tsx";
import { TimerHourglass } from "@/components/features/timer/timer-hourglass.tsx";
import { TimerLayout } from "@/components/features/timer/timer-layout.tsx";
import { usePanelSchedule } from "@/hooks/features/timer/use-panel-schedule.ts";

function OwnTimer(): JSX.Element {
  const t = useTranslations();
  const schedule = usePanelSchedule();
  return (
    <TimerLayout running={schedule !== undefined}>
      {schedule === undefined && (
        <Notice
          leading={
            <Medallion>
              <TimerHourglass elapsedFraction={0} variant="medallion" />
            </Medallion>
          }
        >
          {t("timer.idle", {
            panel: t("timer.openPanel"),
            button: t("timer.start"),
          })}
        </Notice>
      )}
      {schedule !== undefined && <TimerDisplay schedule={schedule} />}
    </TimerLayout>
  );
}

export { OwnTimer };
