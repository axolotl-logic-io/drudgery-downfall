import type { RequestListener } from "node:http";
import { createServer, type Server } from "node:https";
import { HTTP_STATUS } from "@/shared/constants/http-status.ts";
import { isRunRequest, listenLocally } from "./run-requests.mts";

// Next normalizes loopback IPs to localhost, so the browser must use it too.
const HOSTNAME = "localhost";

interface SiteServer {
  readonly origin: string;
  readonly server: Server;
}

async function startSiteServer(
  token: string,
  certificate: { readonly cert: Buffer; readonly key: Buffer },
  handle: RequestListener,
): Promise<SiteServer> {
  const server = createServer(certificate, (request, response) => {
    if (!isRunRequest(request, token)) {
      response.writeHead(HTTP_STATUS.notFound).end();
      return;
    }
    handle(request, response);
  });
  server.on("upgrade", (_request, socket) => socket.destroy());
  const binding = await listenLocally(server);
  const { port } = new URL(binding);
  const origin = `https://${HOSTNAME}:${port}`;
  return { origin, server };
}

export { type SiteServer, startSiteServer };
