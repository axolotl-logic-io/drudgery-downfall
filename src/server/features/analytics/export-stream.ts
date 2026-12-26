import type { Parts } from "@/server/features/analytics/export-parts.ts";
import { saveLater } from "@/server/shared/analytics/save-later.ts";
import { toAppError } from "@/server/shared/errors/to-app-error.ts";

type Bytes = Uint8Array<ArrayBuffer>;

// This leaves time to give the connection back within Vercel's 60 seconds
// (vercel.json).
const TIME_LIMIT_MS = 45_000;

// Each part is read only when the last one was sent, so a slow connection
// doesn't fill the memory. The parts hold a database connection until they
// end, so every way out of here ends them.
function exportStream(parts: Parts, onEnd: () => void): ReadableStream<Bytes> {
  const encoder = new TextEncoder();
  const ended = Promise.withResolvers<void>();
  let limit: ReturnType<typeof setTimeout> | undefined;

  async function end(): Promise<void> {
    clearTimeout(limit);
    try {
      await parts.return();
    } finally {
      onEnd();
      ended.resolve();
    }
  }

  // Vercel can pause the server after the response, before the connection is
  // back.
  saveLater(() => ended.promise);

  return new ReadableStream<Bytes>(
    {
      start: (controller: ReadableStreamDefaultController<Bytes>): void => {
        limit = setTimeout(async () => {
          controller.error(
            toAppError(new Error("The export took too long"), "exportStream"),
          );
          await end();
        }, TIME_LIMIT_MS);
      },
      pull: async (
        controller: ReadableStreamDefaultController<Bytes>,
      ): Promise<void> => {
        try {
          const part = await parts.next();
          if (part.done === true) {
            await end();
            controller.close();
            return;
          }
          controller.enqueue(encoder.encode(part.value));
        } catch (error) {
          await end();
          throw error;
        }
      },
      cancel: end,
    },
    { highWaterMark: 0 },
  );
}

export { exportStream, TIME_LIMIT_MS };
