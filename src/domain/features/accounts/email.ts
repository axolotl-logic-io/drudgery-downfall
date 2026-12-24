import { z } from "zod";
import { EMAIL_MAX } from "@/constants/features/accounts/accounts.ts";

// An address that looks deliverable, trimmed. Whatever else the form holds
// reads as an empty address, which this refuses.
const EMAIL_FIELD = z
  .string()
  .catch("")
  .transform((email) => email.trim())
  .pipe(z.email().max(EMAIL_MAX));

export { EMAIL_FIELD };
