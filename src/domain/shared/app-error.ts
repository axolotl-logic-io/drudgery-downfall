import type { APP_ERROR_CASES } from "@/constants/shared/app-error.ts";

type AppErrorCase = (typeof APP_ERROR_CASES)[number];

export type { AppErrorCase };
