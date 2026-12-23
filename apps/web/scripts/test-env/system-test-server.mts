import type { RequestListener } from "node:http";
import { createServer, type Server } from "node:https";
import { HTTP_STATUS } from "../../src/constants/shared/http-status.ts";
import { isTestRequest, listenForTests } from "./test-http.mts";

// Next normalizes loopback IPs to localhost in proxy URLs. Use the
// same hostname for the router's origin and the browser's.
const HOSTNAME = "localhost";

interface SystemTestServer {
  readonly origin: string;
  readonly server: Server;
}

async function startSystemTestServer(
  token: string,
  certificate: { readonly cert: Buffer; readonly key: Buffer },
  handle: RequestListener,
): Promise<SystemTestServer> {
  const server = createServer(certificate, (request, response) => {
    if (!isTestRequest(request, token)) {
      response.writeHead(HTTP_STATUS.notFound).end();
      return;
    }
    handle(request, response);
  });
  server.on("upgrade", (_request, socket) => socket.destroy());
  const binding = await listenForTests(server);
  const { port } = new URL(binding);
  const origin = `https://${HOSTNAME}:${port}`;
  return { origin, server };
}

export { type SystemTestServer, startSystemTestServer };
