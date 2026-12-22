// How the fake Zotero (fake-zotero.ts) reads requests and answers them.
import type { IncomingMessage, ServerResponse } from "node:http";
import type { FakeState } from "./fake-zotero-state.ts";

const STATUS = {
  ok: 200,
  noContent: 204,
  found: 302,
  badRequest: 400,
  unauthorized: 401,
  forbidden: 403,
  notFound: 404,
  preconditionFailed: 412,
  preconditionRequired: 428,
  serverError: 500,
} as const;

// One request and what the fake answers it with.
interface Exchange {
  readonly state: FakeState;
  readonly origin: string;
  readonly request: IncomingMessage;
  readonly response: ServerResponse;
  readonly url: URL;
}

async function bodyOf(request: IncomingMessage): Promise<string> {
  const chunks: Buffer[] = [];
  for await (const chunk of request) {
    if (!Buffer.isBuffer(chunk)) {
      throw new Error("Expected a buffer from the request");
    }
    chunks.push(chunk);
  }
  return Buffer.concat(chunks).toString("utf8");
}

function sendText(
  response: ServerResponse,
  status: number,
  text: string,
): void {
  response.writeHead(status, { "content-type": "text/plain" }).end(text);
}

function sendJson(
  response: ServerResponse,
  body: unknown,
  headers: Readonly<Record<string, string>> = {},
): void {
  response
    .writeHead(STATUS.ok, { "content-type": "application/json", ...headers })
    .end(JSON.stringify(body));
}

export type { Exchange };
export { bodyOf, STATUS, sendJson, sendText };
