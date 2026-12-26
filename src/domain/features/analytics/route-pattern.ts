import { z } from "zod";
import {
  OTHER_ROUTE,
  ROUTE_PATTERNS,
} from "@/constants/features/analytics/route-patterns.ts";

const ROUTE_PATTERN = z.enum([...ROUTE_PATTERNS, OTHER_ROUTE]);
type RoutePattern = z.infer<typeof ROUTE_PATTERN>;

export type { RoutePattern };
export { ROUTE_PATTERN };
