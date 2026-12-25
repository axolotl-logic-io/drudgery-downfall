import { NextResponse } from "next/server";
import { HTTP_STATUS } from "@/constants/shared/http-status.ts";
import { GRIMOIRES_PATH, SIGN_IN_PATH } from "@/constants/shared/routes.ts";
import { currentUser } from "@/server/features/accounts/current-user.ts";
import {
  finishZoteroConnection,
  withOutcome,
} from "@/server/features/zotero/zotero-connection.ts";
import { AppError } from "@/util/shared/app-error.ts";

// Where Zotero sends the user once they approved or declined access to
// their library, with the temporary token this site gave them. Finishes
// connecting their account on the server, then sends them back to the
// page they started from, or to the Grimoires page when this site failed. A
// signed-out visitor goes to the sign-in page, which says to connect again.
export async function GET(request: Request): Promise<Response> {
  const user = await currentUser();
  if (user === undefined) {
    return NextResponse.redirect(
      new URL(withOutcome(SIGN_IN_PATH, "signed-out"), request.url),
      HTTP_STATUS.seeOther,
    );
  }
  const query = new URL(request.url).searchParams;
  let back: string;
  try {
    back = await finishZoteroConnection(user.id, {
      token: query.get("oauth_token") ?? "",
      verifier: query.get("oauth_verifier") ?? "",
    });
  } catch (error) {
    if (!(error instanceof AppError)) {
      throw error;
    }
    back = withOutcome(GRIMOIRES_PATH, "site-fault");
  }
  return NextResponse.redirect(
    new URL(back, request.url),
    HTTP_STATUS.seeOther,
  );
}
