import { z } from "zod";
import { BROWSER_ACTION_NAMES } from "@/constants/features/analytics/action-names.ts";
import { SPEED_METRICS } from "@/constants/features/analytics/analytics.ts";
import { ROUTE_PATTERN } from "@/domain/features/analytics/route-pattern.ts";
import { GRIMOIRE_ID } from "@/domain/shared/ids.ts";

const USAGE_ENTRIES_MAX = 50;
const USAGE_AGE_MAX_MS = 60_000;
const SPEED_VALUE_MAX = 600_000;

// Zod refuses any field that isn't listed, so nothing else can get in.
const USAGE_ITEM = z.discriminatedUnion("kind", [
  z.strictObject({
    kind: z.literal("view"),
    route: ROUTE_PATTERN,
    grimoireId: GRIMOIRE_ID.optional(),
  }),
  z.strictObject({
    kind: z.literal("speed"),
    route: ROUTE_PATTERN,
    metric: z.enum(SPEED_METRICS),
    value: z.number().min(0).max(SPEED_VALUE_MAX),
  }),
  z.strictObject({
    kind: z.literal("action"),
    action: z.enum(BROWSER_ACTION_NAMES),
    grimoireId: GRIMOIRE_ID.optional(),
  }),
]);
type UsageItem = Readonly<z.infer<typeof USAGE_ITEM>>;

// The browser's clock can be wrong, so it says how long ago each thing
// happened, and the server works out the time.
const USAGE_ENTRY = z.strictObject({
  msAgo: z.number().int().min(0).max(USAGE_AGE_MAX_MS),
  item: USAGE_ITEM,
});

const USAGE_REPORT = z.strictObject({
  pageLoadId: z.guid(),
  entries: USAGE_ENTRY.array().min(1).max(USAGE_ENTRIES_MAX),
});
type UsageReport = z.infer<typeof USAGE_REPORT>;

const USAGE_ANSWER = z.object({ recording: z.boolean() });
type UsageAnswer = z.infer<typeof USAGE_ANSWER>;

export type { UsageAnswer, UsageItem, UsageReport };
export { USAGE_AGE_MAX_MS, USAGE_ANSWER, USAGE_ITEM, USAGE_REPORT };
