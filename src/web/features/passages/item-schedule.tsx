"use client";

import { useTranslations } from "next-intl";
import { type JSX, useId, useOptimistic, useState } from "react";
import type { Schedule } from "@/domain/features/schedules/schedule.ts";
import { isSameSchedule, scheduleOf } from "@/rules/features/schedules/schedule.ts";
import { reportAsyncEventFailure } from "@/web/base/async-event.ts";
import { Card, CardBody, CardHeader } from "@/web/base/card.tsx";
import { Stack } from "@/web/base/stack.tsx";
import { Heading } from "@/web/base/typography.tsx";
import type { ItemActionProps } from "@/web/features/passages/item-actions.tsx";
import { ScheduleFields } from "@/web/features/schedules/schedule-fields.tsx";

/** The days that an item is for, and how often a habit is aimed for. Each change saves at once. */
function ItemSchedule({ item, passage, changes: { runOn } }: ItemActionProps): JSX.Element {
  const t = useTranslations();
  const headingId = useId();
  const [schedule, showSchedule] = useOptimistic(scheduleOf(item));
  const [draft, setDraft] = useState<Schedule | undefined>();
  function save(changed: Schedule): void {
    setDraft(undefined);
    if (isSameSchedule(changed, schedule)) {
      return;
    }
    const { id, text, label } = item;
    reportAsyncEventFailure(
      runOn(
        passage.id,
        { kind: "edit", id, text, label: label?.name, schedule: changed },
        {
          show: () => {
            showSchedule(changed);
          },
          status: t("schedule.saved"),
        },
      ),
    );
  }
  return (
    <Card aria-labelledby={headingId}>
      <CardHeader className="ps-3">
        <Heading id={headingId} size="part" className="py-1.5">
          {t("schedule.heading")}
        </Heading>
      </CardHeader>
      <CardBody>
        <Stack gap={4}>
          <ScheduleFields
            kind={passage.type}
            schedule={draft ?? schedule}
            onChange={save}
            onDraft={setDraft}
          />
        </Stack>
      </CardBody>
    </Card>
  );
}

export { ItemSchedule };
