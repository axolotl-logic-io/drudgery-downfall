import { createServer, type ServerResponse } from "node:http";
import { CommandError } from "#src/cli/drudgery/base/command.ts";
import {
  CLI_APPROVAL_MINUTES,
  CLI_CALLBACK_HOST,
  CLI_CALLBACK_PATH,
} from "#src/shared/constants/cli.ts";
import { MS_PER_MINUTE } from "#src/shared/constants/time.ts";

const OK = 200;
const NOT_FOUND = 404;
const APPROVED = "Go back to the command line. You can close this page.";
const DECLINED = "The command line wasn't signed in. You can close this page.";

interface BrowserAnswer {
  /** Where the site sends the browser after the person answers. */
  readonly redirectUri: string;
  readonly answer: Promise<URL>;
  readonly stop: () => void;
}

function show(response: ServerResponse, status: number, text: string): void {
  response.writeHead(status, {
    "cache-control": "no-store",
    // Otherwise the browser's open connection would keep the command running.
    connection: "close",
    "content-type": "text/plain; charset=utf-8",
  });
  response.end(text);
}

/**
 * Waits on this computer for the browser to bring the site's answer (RFC 8252,
 * section 7.3). It ignores a request without the right state.
 */
async function waitForBrowser(state: string): Promise<BrowserAnswer> {
  const { promise, resolve, reject } = Promise.withResolvers<URL>();
  const listening = Promise.withResolvers<undefined>();
  const server = createServer((request, response) => {
    const url = URL.parse(request.url ?? "", `http://${CLI_CALLBACK_HOST}`);
    if (
      url?.pathname !== CLI_CALLBACK_PATH ||
      url.searchParams.get("state") !== state
    ) {
      show(response, NOT_FOUND, "Not found");
      return;
    }
    show(response, OK, url.searchParams.has("code") ? APPROVED : DECLINED);
    resolve(url);
  });
  server.once("error", listening.reject);
  server.listen(0, CLI_CALLBACK_HOST, () => {
    listening.resolve(undefined);
  });
  await listening.promise;
  const address = server.address();
  if (address === null || typeof address === "string") {
    throw new Error("The server for the browser's answer has no port.");
  }
  const timer = setTimeout(() => {
    reject(new CommandError("Nobody answered in the browser. Try again."));
  }, CLI_APPROVAL_MINUTES * MS_PER_MINUTE);
  return {
    redirectUri: `http://${CLI_CALLBACK_HOST}:${address.port}${CLI_CALLBACK_PATH}`,
    answer: promise,
    stop: (): void => {
      clearTimeout(timer);
      server.close();
    },
  };
}

export { waitForBrowser };
