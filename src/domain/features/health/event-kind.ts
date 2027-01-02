import { z } from "zod";

const EVENT_KIND = z.enum(["adding", "checking-off", "writing"]);

type EventKind = z.infer<typeof EVENT_KIND>;

export type { EventKind };
export { EVENT_KIND };
