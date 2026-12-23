import type { z } from "zod";
import type { USER_ROW } from "@/server/features/accounts/user-rows.ts";

type User = Readonly<z.infer<typeof USER_ROW>>;

export type { User };
