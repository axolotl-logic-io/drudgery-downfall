import { ROOT } from "@/cli/base/repository-root.mts";
import { packageProgram } from "@/cli/shared/run-tool.ts";

/** A checkout, and the Vercel CLI that works on it. */
interface VercelCheckout {
  readonly root: string;
  readonly vercel: string;
}

const THIS_CHECKOUT: VercelCheckout = { root: ROOT, vercel: packageProgram("vercel") };

export type { VercelCheckout };
export { THIS_CHECKOUT };
