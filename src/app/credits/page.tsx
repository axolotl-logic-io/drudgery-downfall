import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import type { JSX } from "react";
import { Panel } from "@/client/base/panel.tsx";
import { Stack } from "@/client/base/stack.tsx";
import {
  licenseLink,
  sourceLink,
} from "@/client/features/site/credit-links.tsx";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations();
  return { title: t("site.pageTitle", { page: t("credits.heading") }) };
}

export default async function CreditsPage(): Promise<JSX.Element> {
  const t = await getTranslations();
  return (
    <Panel variant="feature">
      <Stack gap={4}>
        <p>
          {t.rich("credits.icons", {
            library: sourceLink("https://lucide.dev"),
            license: licenseLink("lucide.txt"),
          })}
        </p>
        <p>
          {t.rich("credits.sounds", {
            fantasy: sourceLink("https://ivyism.itch.io/fantasy-pack"),
            utility: sourceLink(
              "https://opengameart.org/content/jc-sounds-ui-utility-pack-vol-1",
            ),
            packsmithy: sourceLink(
              "https://opengameart.org/content/packsmithy-sfx-sampler-30-synthesised-sound-effects-ui-retro-horror-sci-fi-glitch",
            ),
            license: licenseLink("sound-effects.txt"),
          })}
        </p>
        <p>
          {t.rich("credits.fonts", {
            cormorant: sourceLink(
              "https://github.com/CatharsisFonts/Cormorant",
            ),
            fell: sourceLink(
              "https://fonts.google.com/specimen/IM+Fell+English",
            ),
            jetbrains: sourceLink("https://github.com/JetBrains/JetBrainsMono"),
            sourceSerif: sourceLink(
              "https://github.com/adobe-fonts/source-serif",
            ),
            license: licenseLink("fonts.txt"),
          })}
        </p>
        <p>
          {t.rich("credits.art", {
            source: sourceLink("https://game-icons.net"),
            license: licenseLink("monster-art.txt"),
          })}
        </p>
        <p>
          {t.rich("credits.drawings.cathelineau", {
            badGnome: sourceLink(
              "https://game-icons.net/1x1/cathelineau/bad-gnome.html",
            ),
          })}
        </p>
        <p>
          {t.rich("credits.drawings.lorc", {
            gluttonousSmile: sourceLink(
              "https://game-icons.net/1x1/lorc/gluttonous-smile.html",
            ),
            ifrit: sourceLink("https://game-icons.net/1x1/lorc/ifrit.html"),
            daemonSkull: sourceLink(
              "https://game-icons.net/1x1/lorc/daemon-skull.html",
            ),
          })}
        </p>
        <p>
          {t.rich("credits.drawings.delapouite", {
            troglodyte: sourceLink(
              "https://game-icons.net/1x1/delapouite/troglodyte.html",
            ),
            metroid: sourceLink(
              "https://game-icons.net/1x1/delapouite/metroid.html",
            ),
          })}
        </p>
        <p>
          {t.rich("credits.ratings", {
            lichess: sourceLink("https://lichess.org"),
            scalachess: sourceLink("https://github.com/lichess-org/scalachess"),
          })}
        </p>
      </Stack>
    </Panel>
  );
}
