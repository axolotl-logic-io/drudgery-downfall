"use client";

import { useTranslations } from "next-intl";
import { type JSX, useId } from "react";
import type { Schedule } from "@/domain/features/schedules/schedule.ts";
import { scheduleOf } from "@/rules/features/schedules/schedule.ts";
import { EVERY_DAY } from "@/shared/constants/schedules.ts";
import { Button } from "@/web/base/button.tsx";
import { Card, CardBody, CardHeader } from "@/web/base/card.tsx";
import { mergeClasses } from "@/web/base/merge-classes.ts";
import { Stack } from "@/web/base/stack.tsx";
import { Heading } from "@/web/base/typography.tsx";
import type { ItemActionProps } from "@/web/features/passages/item-actions.tsx";
import { ScheduleDialog } from "@/web/features/schedules/schedule-dialog.tsx";
import { aimText, daysText, inboxText } from "@/web/features/schedules/schedule-text.ts";
import { weekdayName } from "@/web/shared/utils/calendar-days.ts";

/** The days that an item is for, how often a habit is aimed for, and what follows from them. */
function ItemSchedule({ item, passage, changes: { runOn } }: ItemActionProps): JSX.Element {
  const t = useTranslations();
  const headingId = useId();
  const { type: kind } = passage;
  const schedule = scheduleOf(item);
  const { days, aim } = schedule;
  function save(changed: Schedule, refuse: (problem: string) => void): Promise<boolean> {
    return runOn(
      passage.id,
      {
        kind: "edit",
        id: item.id,
        text: item.text,
        label: item.label?.name,
        schedule: changed,
      },
      { status: t("schedule.saved"), formProblem: refuse },
    );
  }
  return (
    <Card aria-labelledby={headingId}>
      <CardHeader className="justify-between ps-3">
        <Heading id={headingId} size="part">
          {t("schedule.heading")}
        </Heading>
        <ScheduleDialog
          kind={kind}
          name={item.text}
          schedule={schedule}
          onSave={save}
          trigger={
            <Button variant="link" size="sm">
              {t("schedule.edit")}
            </Button>
          }
        />
      </CardHeader>
      <CardBody>
        <Stack gap={3}>
          <div>
            <p className="pb-1 text-sm text-muted">
              {t(kind === "habit" ? "schedule.possibleDays" : "schedule.workDays")}
            </p>
            <p className="sr-only">{daysText(t, days)}</p>
            <span aria-hidden="true" className="flex flex-wrap gap-1">
              {EVERY_DAY.map((day) => (
                <span
                  key={day}
                  className={mergeClasses(
                    "rounded-control border border-line-soft px-2 py-1 text-sm text-muted",
                    days.includes(day) && "border-primary bg-primary text-on-primary",
                  )}
                >
                  {weekdayName(day)}
                </span>
              ))}
            </span>
          </div>
          {aim !== undefined && (
            <div>
              <p className="text-sm text-muted">{t("schedule.aimHeading")}</p>
              <p className="font-semibold">{aimText(t, aim)}</p>
            </div>
          )}
          <p className="text-sm">{inboxText(t, kind, schedule)}</p>
        </Stack>
      </CardBody>
    </Card>
  );
}

export { ItemSchedule };
