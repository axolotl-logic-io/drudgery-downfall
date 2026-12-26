import { z } from "zod";
import {
  BREADCRUMB_KINDS,
  BREADCRUMBS_MAX,
  ERROR_MESSAGE_MAX,
  ERROR_NAME_MAX,
  ERROR_STACK_MAX,
  ERRORS_PER_REQUEST,
} from "@/constants/features/analytics/analytics.ts";
import { ROUTE_PATTERN } from "@/domain/features/analytics/route-pattern.ts";
import { GRIMOIRE_ID } from "@/domain/shared/ids.ts";

const STATUS_MAX = 599;
const DIGEST_MAX = 100;

// Zod drops every field that isn't listed.
const BREADCRUMB = z.object({
  kind: z.enum(BREADCRUMB_KINDS),
  at: z.iso.datetime(),
  route: ROUTE_PATTERN.optional(),
  status: z.number().int().min(0).max(STATUS_MAX).optional(),
});
type Breadcrumb = z.infer<typeof BREADCRUMB>;

// The server cleans the name, message and stack again before it saves them.
const BROWSER_ERROR = z.object({
  name: z.string().max(ERROR_NAME_MAX),
  message: z.string().max(ERROR_MESSAGE_MAX),
  stack: z.string().max(ERROR_STACK_MAX).optional(),
  route: ROUTE_PATTERN,
  pageLoadId: z.guid(),
  grimoireId: GRIMOIRE_ID.optional(),
  digest: z.string().max(DIGEST_MAX).optional(),
  breadcrumbs: BREADCRUMB.array().max(BREADCRUMBS_MAX),
});
type BrowserError = z.infer<typeof BROWSER_ERROR>;

const BROWSER_ERRORS = z.object({
  errors: BROWSER_ERROR.array().min(1).max(ERRORS_PER_REQUEST),
});
type BrowserErrors = z.infer<typeof BROWSER_ERRORS>;

export type { Breadcrumb, BrowserError, BrowserErrors };
export { BROWSER_ERRORS };
