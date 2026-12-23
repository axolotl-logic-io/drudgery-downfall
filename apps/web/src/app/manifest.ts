import type { MetadataRoute } from "next";
import { APP_COLORS, APP_ICONS } from "@/components/features/site/web-app.ts";
import { HOME_PATH } from "@/constants/shared/routes.ts";
import { SITE_COPY } from "@/copy/shared/site.ts";

// The PNG icon a phone shows for the app at its size.
function pngIcon(
  icon: { readonly src: string; readonly size: number },
  purpose: "any" | "maskable",
): NonNullable<MetadataRoute.Manifest["icons"]>[number] {
  return {
    src: icon.src,
    sizes: `${icon.size}x${icon.size}`,
    type: "image/png",
    purpose,
  };
}

// The web app manifest at /manifest.webmanifest, which lets a phone install
// the app on its Home Screen and open it in its own window, at the
// landing page.
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: SITE_COPY.name,
    short_name: SITE_COPY.name,
    description: SITE_COPY.tagline,
    id: HOME_PATH,
    start_url: HOME_PATH,
    scope: HOME_PATH,
    display: "standalone",
    background_color: APP_COLORS.lightBackground,
    theme_color: APP_COLORS.lightBackground,
    icons: [
      pngIcon(APP_ICONS.small, "any"),
      pngIcon(APP_ICONS.large, "any"),
      pngIcon(APP_ICONS.large, "maskable"),
    ],
  };
}
