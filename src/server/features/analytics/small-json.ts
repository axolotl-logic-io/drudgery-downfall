type SmallJson =
  | { readonly kind: "read"; readonly value: unknown }
  | { readonly kind: "too-large" | "invalid" };

const TOO_LARGE: SmallJson = { kind: "too-large" };
const INVALID: SmallJson = { kind: "invalid" };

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
async function readSmallJson(
  request: Request,
  maxBytes: number,
): Promise<SmallJson> {
  if (Number(request.headers.get("content-length")) > maxBytes) {
    return TOO_LARGE;
  }
  if (request.body === null) {
    return INVALID;
  }
  const body = request.body.pipeThrough(refuseOver(maxBytes));
  try {
    const value: unknown = await new Response(body).json();
    return { kind: "read", value };
  } catch (error) {
    return error instanceof TooLargeError ? TOO_LARGE : INVALID;
  }
}

// Every current browser sends this header, so another site can't post here
// from someone's browser.
function isFromThisSite(request: Request): boolean {
  return request.headers.get("sec-fetch-site") === "same-origin";
}

export type { SmallJson };
export { isFromThisSite, readSmallJson };
