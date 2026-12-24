import type {
  IncomingMessage,
  RequestListener,
  ServerResponse,
} from "node:http";
import process from "node:process";
import { setDefaultCACertificates } from "node:tls";
import next from "next";
import {
  processSetting,
  updateProcessEnvironment,
} from "../../../../scripts/node-environment.ts";
import { HTTP_STATUS } from "../../src/constants/shared/http-status.ts";
import {
  createSiteCertificate,
  type SiteCertificate,
} from "./site-certificate.mts";
import { type SiteServer, startSiteServer } from "./site-server.mts";
import { countStatements } from "./statement-counter.mts";

const token = processSetting("runId");
if (token === undefined || token === "") {
  throw new Error("The site needs Playwright's run ID");
}

const certificate: SiteCertificate = await createSiteCertificate(
  `playwright-runs/${token}`,
);
// Next fetches this same site to resolve Server Action redirects.
setDefaultCACertificates([certificate.cert]);
let handle: RequestListener | undefined;
const { origin, server }: SiteServer = await startSiteServer(
  token,
  certificate,
  (request, response) => {
    if (handle === undefined) {
      response.writeHead(HTTP_STATUS.serviceUnavailable).end();
      return;
    }
    handle(request, response);
  },
);
try {
  updateProcessEnvironment({ APP_ORIGIN: origin });
  const { hostname, port } = new URL(origin);
  const site = next({
    dev: false,
    hostname,
    port: Number(port),
    httpServer: server,
  });
  await site.prepare();
  const nextRequest = site.getRequestHandler();
  handle = countStatements(
    (request: IncomingMessage, response: ServerResponse): void => {
      nextRequest(request, response).catch((error: unknown) => {
        console.error(error);
        response.destroy();
      });
    },
  );
  process.stdout.write(
    `Playwright site DRUDGERY_DOWNFALL_PLAYWRIGHT_ORIGIN=${origin} NODE_EXTRA_CA_CERTS=${certificate.path}\n`,
  );
} catch (error) {
  await server[Symbol.asyncDispose]();
  throw error;
}
