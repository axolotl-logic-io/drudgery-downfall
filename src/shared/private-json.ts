import { NO_STORE } from "@/shared/constants/http-headers.ts";
import { HTTP_STATUS } from "@/shared/constants/http-status.ts";

/** Answers a request with JSON that no cache may keep. */
function privateJson(value: object, status: number = HTTP_STATUS.ok): Response {
  return Response.json(value, { status, headers: NO_STORE });
}

export { privateJson };
