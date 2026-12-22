import { NextResponse } from "next/server";
import { currentUser } from "@/server/auth/current-user.ts";
import { finishZoteroConnection } from "@/server/writes/zotero/zotero-connection.ts";
import { HTTP_STATUS } from "@/shared/constants/http-status.ts";
import { SIGN_IN_PATH } from "@/shared/constants/routes.ts";

// Where Zotero sends the user once they approved or declined access to
// their library, with the temporary token this site gave them. Finishes
// connecting their account on the server, then sends them back to the
// page they started from.
export async function GET(request: Request): Promise<Response> {
  const user = await currentUser();
  if (user === undefined) {
    return NextResponse.redirect(
      new URL(SIGN_IN_PATH, request.url),
      HTTP_STATUS.seeOther,
    );
  }
  const query = new URL(request.url).searchParams;
  const back = await finishZoteroConnection(user.id, {
    token: query.get("oauth_token") ?? "",
    verifier: query.get("oauth_verifier") ?? undefined,
  });
  return NextResponse.redirect(
    new URL(back, request.url),
    HTTP_STATUS.seeOther,
  );
}
