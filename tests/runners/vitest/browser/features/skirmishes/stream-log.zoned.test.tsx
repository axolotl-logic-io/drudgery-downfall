import { describe, expect, test } from "vitest";
import { page } from "vitest/browser";
import { CORRESPONDENCE_VIEW, SKIRMISH_VIEW } from "#storybook/shared/skirmishes.ts";
import { render } from "#tests/runners/vitest/browser/shared/render-with-text-test-kit.tsx";
import { requireTestCondition } from "#tests/shared/condition-test-kit.ts";
import { StreamLog } from "@/web/features/skirmishes/battle-log.tsx";

const ZONE = Intl.DateTimeFormat().resolvedOptions().timeZone;

/** When the live sample's last hit landed and the correspondence sample began, in each zone. */
const TIMES: Readonly<Record<string, { readonly live: string; readonly past: string }>> = {
  "America/New_York": { live: "9:06 AM", past: "Thu 1:12 PM" },
  "Asia/Tokyo": { live: "11:06 PM", past: "Fri 3:12 AM" },
};

function zoneTimes(): { readonly live: string; readonly past: string } {
  const times = TIMES[ZONE];
  requireTestCondition(
    times !== undefined,
    `${ZONE} is not one of ${Object.keys(TIMES).join(", ")}`,
  );
  return times;
}

const newestTime = page.getByRole("listitem").first().getByRole("time");

describe(`the stream view's log, in ${ZONE}`, () => {
  test("gives the time in the browser's zone", async () => {
    await render(<StreamLog view={SKIRMISH_VIEW} />);

    await expect.element(newestTime).toHaveTextContent(zoneTimes().live);
  });

  test("adds the day of the week when it shows a line from before today", async () => {
    await render(
      <StreamLog view={{ ...CORRESPONDENCE_VIEW, log: CORRESPONDENCE_VIEW.log.slice(0, 1) }} />,
    );

    await expect.element(newestTime).toHaveTextContent(zoneTimes().past);
  });
});
