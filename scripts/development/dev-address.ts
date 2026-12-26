import { developmentPortSetting } from "#scripts/node-environment.mts";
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
