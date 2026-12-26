import { receiveBrowserErrors } from "@/server/features/analytics/receive-browser-errors.ts";

export async function POST(request: Request): Promise<Response> {
  return new Response(null, { status: await receiveBrowserErrors(request) });
}
