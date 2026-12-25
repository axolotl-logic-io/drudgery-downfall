// The development site's address. A running `next dev` records its address
// in .next/dev/lock, whatever port it was given, so the sign-in link points
// at the server that is actually running. Without one, the address is the
// one `next dev` would take: PORT, or Next's default.
import { developmentPortSetting } from "#scripts/node-environment.ts";
import { ROOT } from "#scripts/repository-root.mts";
import { runningDevelopmentServer } from "./dev-server.ts";

const NEXT_DEFAULT_PORT = "3000";

async function devOrigin(root: string = ROOT): Promise<string> {
  const server = await runningDevelopmentServer(root);
  if (server !== undefined) {
    return new URL(server.appUrl).origin;
  }
  return `http://localhost:${developmentPortSetting() ?? NEXT_DEFAULT_PORT}`;
}

export { devOrigin };
