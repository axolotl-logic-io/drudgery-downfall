import type { ComponentType, JSX } from "react";
import { PeriodHeading } from "@/client/features/passages/date-heading.tsx";
import preview from "../../../../.storybook/preview.tsx";
import { TODAY } from "../../../fixtures/passages.ts";

// A period's column heading in Home's streak tables, in a table row of its
// own.
const meta = preview.meta({
  title: "Features/Passages/Period Heading",
  component: PeriodHeading,
  tags: ["autodocs"],
  args: { cadence: "daily", start: TODAY, today: TODAY },
  decorators: [
    (Story: ComponentType): JSX.Element => (
      <div className="@container">
        <table>
          <thead>
            <tr>
              <Story />
            </tr>
          </thead>
        </table>
      </div>
    ),
  ],
});

export const Today = meta.story({});

export const OtherDay = meta.story({ args: { start: "2026-04-10" } });

export const Week = meta.story({
  args: { cadence: "weekly", start: "2026-04-12" },
});

export const Month = meta.story({
  args: { cadence: "monthly", start: "2026-04-01" },
});
