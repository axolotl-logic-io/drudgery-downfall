import { z } from "zod";
import {
  ACTION_NAMES,
  ACTION_OUTCOMES,
  type ACTION_REASONS,
  type BROWSER_ACTION_NAMES,
} from "@/constants/features/analytics/action-names.ts";
import type {
  DEVICE_KINDS,
  SPEED_METRICS,
  TOTAL_KINDS,
  TOTAL_PERIODS,
} from "@/constants/features/analytics/analytics.ts";
import type { AppErrorCase } from "@/domain/shared/app-error.ts";

const ACTION_NAME = z.enum(ACTION_NAMES);
type ActionName = z.infer<typeof ACTION_NAME>;
type BrowserActionName = (typeof BROWSER_ACTION_NAMES)[number];

const ACTION_OUTCOME = z.enum(ACTION_OUTCOMES);
type ActionOutcome = z.infer<typeof ACTION_OUTCOME>;
type ActionReason = (typeof ACTION_REASONS)[number] | AppErrorCase;

type DeviceKind = (typeof DEVICE_KINDS)[number];
type SpeedMetric = (typeof SPEED_METRICS)[number];
type TotalPeriod = (typeof TOTAL_PERIODS)[number];
type TotalKind = (typeof TOTAL_KINDS)[number];

export type {
  ActionName,
  ActionOutcome,
  ActionReason,
  BrowserActionName,
  DeviceKind,
  SpeedMetric,
  TotalKind,
  TotalPeriod,
};
export { ACTION_NAME, ACTION_OUTCOME };
