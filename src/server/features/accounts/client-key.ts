import { z } from "zod";
import {
  isVercelDeployment,
  shouldTrustForwardedFor,
} from "@/server/shared/env.ts";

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

const IPV6_GROUPS = 8;
const NETWORK_GROUPS = 4;
const GROUP_DIGITS = 4;
const MAPPED_IPV4 = /^::ffff:(?<high>[\da-f]+):(?<low>[\da-f]+)$/u;

function groupsOf(side: string | undefined): string[] {
  return side === undefined || side === "" ? [] : side.split(":");
}

function clientNetwork(address: string): string {
  if (!address.includes(":")) {
    return address;
  }
  const normalized = new URL(`http://[${address}]`).hostname.slice(1, -1);
  const mapped = MAPPED_IPV4.exec(normalized)?.groups;
  if (mapped !== undefined) {
    const { high = "", low = "" } = mapped;
    return new URL(`http://0x${high}${low.padStart(GROUP_DIGITS, "0")}`)
      .hostname;
  }
  const [before, after] = normalized.split("::");
  const start = groupsOf(before);
  const end = groupsOf(after);
  const zeros = Array.from(
    { length: IPV6_GROUPS - start.length - end.length },
    () => "0",
  );
  return [...start, ...zeros, ...end].slice(0, NETWORK_GROUPS).join(":");
}

function clientKeyFromHeaders(headers: Headers): string {
  const address = IP_ADDRESS.safeParse(trustedAddress(headers)).data;
  return address === undefined ? "unknown" : clientNetwork(address);
}

export { clientKeyFromHeaders, clientNetwork };
