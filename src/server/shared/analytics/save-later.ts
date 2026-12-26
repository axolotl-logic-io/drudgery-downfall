import { waitUntil } from "@vercel/functions";
import { after } from "next/server";
import { isNextServer } from "@/server/shared/env.ts";

// Next refuses after() outside a request. The work must handle its own
// failures.
function saveLater(work: () => Promise<void>): void {
  try {
    after(work);
  } catch {
    if (isNextServer()) {
      waitUntil(work());
    }
  }
}

export { saveLater };
