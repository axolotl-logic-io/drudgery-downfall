import { systemNowMs } from "@/shared/clock.ts";
import { EXPORT_ENDING } from "@/shared/constants/export-file.ts";
import { HTTP_STATUS } from "@/shared/constants/http-status.ts";

type ExportResult = "exported" | "limited" | "busy" | "failed";
type Bytes = Uint8Array<ArrayBuffer>;

// A screen reader says each new amount, so they can't come often.
const PROGRESS_EVERY_MS = 5000;
const DOWNLOAD_URL_LIFETIME_MS = 1000;

function saveDownload(file: Blob, fileName: string): void {
  const url = URL.createObjectURL(file);
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  link.click();
  globalThis.setTimeout(() => {
    URL.revokeObjectURL(url);
  }, DOWNLOAD_URL_LIFETIME_MS);
}

function countBytes(
  onProgress: (bytes: number) => void,
): TransformStream<Bytes, Bytes> {
  let bytes = 0;
  let toldAt = systemNowMs();
  return new TransformStream({
    transform: (
      chunk: Bytes,
      controller: TransformStreamDefaultController<Bytes>,
    ): void => {
      bytes += chunk.byteLength;
      const now = systemNowMs();
      if (now - toldAt >= PROGRESS_EVERY_MS) {
        toldAt = now;
        onProgress(bytes);
      }
      controller.enqueue(chunk);
    },
  });
}

async function isWhole(file: Blob): Promise<boolean> {
  return (await file.slice(-EXPORT_ENDING.length).text()) === EXPORT_ENDING;
}

async function downloadExport(
  path: string,
  fileName: string,
  onProgress: (bytes: number) => void,
): Promise<ExportResult> {
  try {
    const response = await fetch(path, { cache: "no-store" });
    if (response.status === HTTP_STATUS.tooManyRequests) {
      return "limited";
    }
    if (response.status === HTTP_STATUS.serviceUnavailable) {
      return "busy";
    }
    if (!response.ok || response.body === null) {
      return "failed";
    }
    const file = await new Response(
      response.body.pipeThrough(countBytes(onProgress)),
      { headers: { "Content-Type": "application/json" } },
    ).blob();
    if (!(await isWhole(file))) {
      return "failed";
    }
    saveDownload(file, fileName);
    return "exported";
  } catch {
    return "failed";
  }
}

export type { ExportResult };
export { downloadExport, PROGRESS_EVERY_MS };
