import type { Metadata } from "next";
import type { JSX } from "react";
import { Panel } from "@/components/base/panel.tsx";
import { Stack } from "@/components/base/stack.tsx";
import { TextLink } from "@/components/base/typography.tsx";
import { CREDITS_COPY } from "@/copy/features/site/credits.ts";

export const metadata: Metadata = {
  title: CREDITS_COPY.title,
};

// Public attribution for icons, sound effects, fonts and monster art, on a
// panel as the not-found and error pages are.
export default function CreditsPage(): JSX.Element {
  return (
    <Panel variant="feature">
      <Stack gap={4}>
        <p>
          {CREDITS_COPY.iconCredit(
            <TextLink as="a" href="https://lucide.dev" key="lucide">
              {CREDITS_COPY.iconLibrary}
            </TextLink>,
            <TextLink
              href="/licenses/lucide.txt"
              key="isc"
              prefetch={false}
              rel="license"
            >
              {CREDITS_COPY.iconLicense}
            </TextLink>,
          )}
        </p>
        <p>
          {CREDITS_COPY.soundCredit(
            CREDITS_COPY.soundPacks.map(({ title, author, href }) => (
              <span key={href}>
                {CREDITS_COPY.soundPack(
                  <TextLink as="a" href={href} key="pack">
                    {title}
                  </TextLink>,
                  author,
                )}
              </span>
            )),
            <TextLink
              href="/licenses/sound-effects.txt"
              key="cc-by"
              prefetch={false}
              rel="license"
            >
              {CREDITS_COPY.soundLicense}
            </TextLink>,
          )}
        </p>
        <p>
          {CREDITS_COPY.fontCredit(
            CREDITS_COPY.fonts.map(({ name, href }) => (
              <TextLink as="a" href={href} key={href}>
                {name}
              </TextLink>
            )),
            <TextLink
              href="/licenses/fonts.txt"
              key="ofl"
              prefetch={false}
              rel="license"
            >
              {CREDITS_COPY.fontLicense}
            </TextLink>,
          )}
        </p>
        <p>
          {CREDITS_COPY.artCredit(
            <TextLink as="a" href={CREDITS_COPY.artSource} key="game-icons">
              {CREDITS_COPY.artSourceName}
            </TextLink>,
            <TextLink
              href="/licenses/monster-art.txt"
              key="cc-by-3"
              prefetch={false}
              rel="license"
            >
              {CREDITS_COPY.artLicense}
            </TextLink>,
          )}
        </p>
        {CREDITS_COPY.artists.map(({ name, drawings }) => (
          <p key={name}>
            {CREDITS_COPY.artistDrawings(
              name,
              drawings.map(({ title, href }) => (
                <TextLink as="a" href={href} key={href}>
                  {title}
                </TextLink>
              )),
            )}
          </p>
        ))}
      </Stack>
    </Panel>
  );
}
