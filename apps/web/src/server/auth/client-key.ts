import { z } from "zod";
import {
  isVercelDeployment,
  shouldTrustForwardedFor,
} from "@/server/infrastructure/env.ts";

const IP_ADDRESS = z.union([z.ipv4(), z.ipv6()]);

function trustedAddress(headers: Headers): string | undefined {
  if (isVercelDeployment()) {
    return headers.get("x-vercel-forwarded-for")?.trim();
  }
  if (shouldTrustForwardedFor()) {
    return headers.get("x-forwarded-for")?.split(",").at(-1)?.trim();
  }
  return undefined;
}

// Names the client by its trusted IP address. Requests without one share a
// bucket so they still count toward the sign-in email limits.
function clientKeyFromHeaders(headers: Headers): string {
  return IP_ADDRESS.safeParse(trustedAddress(headers)).data ?? "unknown";
}

export { clientKeyFromHeaders };
