import { LocalTime } from "@/components/base/local-time.tsx";
import preview from "../../../.storybook/preview.tsx";

const meta = preview.meta({
  component: LocalTime,
  tags: ["autodocs"],
  args: { dateTime: new Date("2026-12-19T15:38:00Z"), detail: "minute" },
});

export const Minute = meta.story({});

export const Day = meta.story({
  args: { detail: "day" },
});
