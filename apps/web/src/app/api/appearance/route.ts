import { z } from "zod";
import { HTTP_STATUS } from "@/shared/domain/http-status.ts";
import { themeCookieHeader } from "@/shared/presentation/themes/theme-choice.ts";
import { THEMES } from "@/shared/presentation/themes/themes.ts";

const CHOICE = z.object({ theme: z.enum(THEMES) });

// Saves only this browser's theme. Signed-out pages use this route too.
export async function PUT(request: Request): Promise<Response> {
  const url = new URL(request.url);
  if (request.headers.get("origin") !== url.origin) {
    return new Response(null, { status: HTTP_STATUS.forbidden });
  }
  const contentType = request.headers.get("content-type")?.split(";").at(0);
  if (contentType !== "application/json") {
    return new Response(null, { status: HTTP_STATUS.badRequest });
  }
  const raw: unknown = await request.json().catch(() => undefined);
  const choice = CHOICE.safeParse(raw);
  if (!choice.success) {
    return new Response(null, { status: HTTP_STATUS.badRequest });
  }
  return new Response(null, {
    status: HTTP_STATUS.noContent,
    headers: {
      "set-cookie": themeCookieHeader(
        choice.data.theme,
        url.protocol === "https:",
      ),
    },
  });
}
