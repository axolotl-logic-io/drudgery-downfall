import { type NextRequest, NextResponse } from "next/server";
import {
  APPROVAL_COOKIE,
  answerCliAuthPost,
  startCliApproval,
} from "@/server/features/cli/cli-auth-requests.ts";
import { systemNow } from "@/shared/clock.ts";
import { CLI_APPROVE_PATH, CLI_AUTHORIZE_PATH } from "@/shared/constants/cli.ts";
import { NO_STORE } from "@/shared/constants/http-headers.ts";
import { HTTP_STATUS } from "@/shared/constants/http-status.ts";

export async function GET(request: NextRequest): Promise<Response> {
  if (request.nextUrl.pathname !== CLI_AUTHORIZE_PATH) {
    return new Response(null, { status: HTTP_STATUS.notFound });
  }
  const approval = await startCliApproval(request, systemNow());
  const page = new URL(CLI_APPROVE_PATH, request.url);
  const response = NextResponse.redirect(approval.kind === "elsewhere" ? approval.url : page, {
    status: HTTP_STATUS.seeOther,
    headers: NO_STORE,
  });
  // The page's address stays short, and signing in first keeps the request.
  response.cookies.set({
    ...APPROVAL_COOKIE,
    ...(approval.kind === "ask" ? { value: approval.signedQuery } : { value: "", maxAge: 0 }),
  });
  return response;
}

export async function POST(
  request: Request,
  { params }: RouteContext<"/api/cli/auth/[...path]">,
): Promise<Response> {
  const { path } = await params;
  return await answerCliAuthPost(path, request, systemNow());
}
