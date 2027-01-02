import { once } from "node:events";
import type { IncomingMessage, Server } from "node:http";

const LISTEN_TIMEOUT_MS = 5000;
const RUN_HEADER = "x-drudgery-downfall-measure-run";
const LOOPBACK = "127.0.0.1";

async function listenLocally(server: Server): Promise<string> {
  try {
    const listening = once(server, "listening", {
      signal: AbortSignal.timeout(LISTEN_TIMEOUT_MS),
    });
    server.listen(0, LOOPBACK);
    await listening;
    const address = server.address();
    if (address === null || typeof address === "string") {
      throw new Error("The site did not open a local port");
    }
    return `http://${LOOPBACK}:${address.port}`;
  } catch (error) {
    await server[Symbol.asyncDispose]();
    throw error;
  }
}

function runRequestHeaders(token: string): Record<string, string> {
  return { [RUN_HEADER]: token };
}

function isRunRequest(request: IncomingMessage, token: string): boolean {
  return request.headers[RUN_HEADER] === token;
}

export { isRunRequest, listenLocally, runRequestHeaders };
