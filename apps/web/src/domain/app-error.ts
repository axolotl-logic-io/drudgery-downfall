import type { APP_ERROR_CASES } from "@/shared/constants/app-error.ts";

type AppErrorCase = (typeof APP_ERROR_CASES)[number];

export type { AppErrorCase };
