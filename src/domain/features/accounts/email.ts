import { z } from "zod";
import { EMAIL_MAX } from "@/constants/features/accounts/accounts.ts";

const EMAIL_FIELD = z
  .string()
  .catch("")
  .transform((email) => email.trim())
  .pipe(z.email().max(EMAIL_MAX));

export { EMAIL_FIELD };
