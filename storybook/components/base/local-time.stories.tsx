import preview from "#.storybook/preview.tsx";
import { LocalTime } from "@/components/base/local-time.tsx";

const meta = preview.meta({
  component: LocalTime,
  args: { dateTime: new Date("2026-12-19T15:38:00Z"), detail: "minute" },
});

export const Minute = meta.story({});

export const Day = meta.story({
  args: { detail: "day" },
});
