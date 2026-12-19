import { fn } from "storybook/test";
import { DateCalendar } from "@/client/features/passages/date-calendar.tsx";
import type { LocalDate } from "@/shared/domain/streaks/streaks.ts";
import preview from "../../../../.storybook/preview.tsx";

const TODAY: LocalDate = "2026-12-19";

const meta = preview.meta({
  title: "Features/Passages/Date Calendar",
  component: DateCalendar,
  tags: ["autodocs"],
  args: {
    label: "Prophecy day",
    today: TODAY,
    onChoose: fn(),
  },
});

export const TodaySelected = meta.story({
  args: {
    chosen: TODAY,
  },
});

export const UpcomingSelected = meta.story({
  args: {
    chosen: "2026-12-28",
  },
});
