// Installed app assets, sound effects, monster drawings and the licences
// Credits links to remain public.

import { unstable_doesMiddlewareMatch as doesProxyMatch } from "next/experimental/testing/server";
import { describe, expect, test } from "vitest";
import { APP_ICONS } from "@/components/features/site/web-app.ts";
import { SOUNDS } from "@/components/features/sounds/sound-effects.ts";
import { config } from "@/proxy.ts";

const PUBLIC_FILES: readonly string[] = [
  "/manifest.webmanifest",
  "/textures/ivory-vellum.webp",
  "/textures/soot-brass.webp",
  "/textures/espresso-leather.webp",
  ...Object.values(SOUNDS).map(({ file }) => file),
  "/monsters/gnome.svg",
  "/licenses/fonts.txt",
  "/licenses/lucide.txt",
  "/licenses/monster-art.txt",
  "/licenses/sound-effects.txt",
  APP_ICONS.small.src,
  APP_ICONS.large.src,
  APP_ICONS.apple.src,
];

describe("web app asset access", () => {
  test("public app assets, textures, sounds, monsters and licences are available without a session", () => {
    expect.hasAssertions();

    for (const path of PUBLIC_FILES) {
      expect(
        doesProxyMatch({ config, url: `http://localhost${path}` }),
        path,
      ).toBe(false);
    }
  });

  test("the pages around them still need a session", () => {
    expect.hasAssertions();

    for (const path of [
      "/",
      "/profile",
      "/settings",
      "/sw.js",
      "/iconsettings",
      "/texturesettings",
      "/soundsettings",
      "/monstersettings",
      "/licensesettings",
      "/api/images/private",
    ]) {
      expect(
        doesProxyMatch({ config, url: `http://localhost${path}` }),
        path,
      ).toBe(true);
    }
  });
});
