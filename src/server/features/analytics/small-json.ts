type SmallBody<Value> =
  | { readonly kind: "read"; readonly value: Value }
  | { readonly kind: "too-large" | "invalid" };
type SmallJson = SmallBody<unknown>;

const TOO_LARGE = { kind: "too-large" } as const;
const INVALID = { kind: "invalid" } as const;

class TooLargeError extends Error {
  constructor() {
    super("The body is too large");
    this.name = "TooLargeError";
  }
}

type Bytes = Uint8Array<ArrayBuffer>;

function refuseOver(maxBytes: number): TransformStream<Bytes, Bytes> {
  let bytes = 0;
  return new TransformStream({
    transform: (
      chunk: Bytes,
      controller: TransformStreamDefaultController<Bytes>,
    ): void => {
      bytes += chunk.byteLength;
      if (bytes > maxBytes) {
        controller.error(new TooLargeError());
        return;
      }
      controller.enqueue(chunk);
    },
  });
}

// A request can leave out its length or lie about it, so this counts what
// arrives.
async function readSmall<Value>(
  request: Request,
  maxBytes: number,
  read: (body: Response) => Promise<Value>,
): Promise<SmallBody<Value>> {
  if (Number(request.headers.get("content-length")) > maxBytes) {
    return TOO_LARGE;
  }
  if (request.body === null) {
    return INVALID;
  }
  const body = request.body.pipeThrough(refuseOver(maxBytes));
  try {
    return { kind: "read", value: await read(new Response(body)) };
  } catch (error) {
    return error instanceof TooLargeError ? TOO_LARGE : INVALID;
  }
}

function readSmallJson(request: Request, maxBytes: number): Promise<SmallJson> {
  return readSmall(request, maxBytes, (body): Promise<unknown> => body.json());
}

function readSmallText(
  request: Request,
  maxBytes: number,
): Promise<SmallBody<string>> {
  return readSmall(request, maxBytes, (body) => body.text());
}

// Every current browser sends this header, so another site can't post here
// from someone's browser.
function isFromThisSite(request: Request): boolean {
  return request.headers.get("sec-fetch-site") === "same-origin";
}

export type { SmallJson };
export { isFromThisSite, readSmallJson, readSmallText };
