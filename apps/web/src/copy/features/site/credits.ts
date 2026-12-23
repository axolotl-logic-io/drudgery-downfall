// The text of the Credits page.
import type { ReactNode } from "react";
import { pageTitle } from "@/copy/shared/site.ts";

// Runs items as a list: "A, B and C".
function listOf(items: readonly ReactNode[]): ReactNode[] {
  return items.flatMap((item, index): ReactNode[] => {
    if (index === 0) {
      return [item];
    }
    if (index === items.length - 1) {
      return [" and ", item];
    }
    return [", ", item];
  });
}

const CREDITS_COPY = {
  title: pageTitle("Credits"),
  heading: "Credits",
  // The link to the page in the site panel, on every page.
  panelLink: "Credits",
  // A sentence that contains a link is a function of the link, so the
  // sentence reads whole here and its spacing stays in the sentence. Elements
  // passed in need keys, because the sentence comes back as a list.
  iconCredit: (libraryLink: ReactNode, licenseLink: ReactNode): ReactNode[] => [
    "Icons by ",
    libraryLink,
    ", licensed under the ",
    licenseLink,
    ".",
  ],
  iconLibrary: "Lucide",
  iconLicense: "ISC License",
  // The packs, each a link and its author, run as a list.
  soundCredit: (
    packs: readonly ReactNode[],
    licenseLink: ReactNode,
  ): ReactNode[] => [
    "Sound effects from ",
    ...listOf(packs),
    ", licensed under the ",
    licenseLink,
    ".",
  ],
  soundPack: (packLink: ReactNode, author: string): ReactNode[] => [
    packLink,
    ` by ${author}`,
  ],
  soundPacks: [
    {
      title: "Fantasy Sound Effects",
      author: "ivy",
      href: "https://ivyism.itch.io/fantasy-pack",
    },
    {
      title: "UI Utility Pack Vol 1",
      author: "JC Sounds",
      href: "https://opengameart.org/content/jc-sounds-ui-utility-pack-vol-1",
    },
    {
      title: "Packsmithy SFX sampler",
      author: "Packsmithy (packsmithy.com)",
      href: "https://opengameart.org/content/packsmithy-sfx-sampler-30-synthesised-sound-effects-ui-retro-horror-sci-fi-glitch",
    },
  ],
  soundLicense: "Creative Commons Attribution 4.0 International License",
  // The fonts, each a link, run as a list.
  fontCredit: (
    fonts: readonly ReactNode[],
    licenseLink: ReactNode,
  ): ReactNode[] => [
    "Set in the fonts ",
    ...listOf(fonts),
    ", licensed under the ",
    licenseLink,
    ".",
  ],
  fonts: [
    {
      name: "Cormorant Garamond",
      href: "https://github.com/CatharsisFonts/Cormorant",
    },
    {
      name: "IM Fell English",
      href: "https://fonts.google.com/specimen/IM+Fell+English",
    },
    {
      name: "JetBrains Mono",
      href: "https://github.com/JetBrains/JetBrainsMono",
    },
    { name: "Nunito", href: "https://github.com/googlefonts/nunito" },
    {
      name: "Source Serif 4",
      href: "https://github.com/adobe-fonts/source-serif",
    },
    {
      name: "UnifrakturMaguntia",
      href: "https://unifraktur.sourceforge.net/maguntia.html",
    },
  ],
  fontLicense: "SIL Open Font License 1.1",
  artCredit: (sourceLink: ReactNode, licenseLink: ReactNode): ReactNode[] => [
    "Monster art by Cathelineau, Lorc and Delapouite, from ",
    sourceLink,
    ", licensed under the ",
    licenseLink,
    ".",
  ],
  // Each artist's drawings, each a link to its page, run as a list.
  artistDrawings: (
    artist: string,
    drawings: readonly ReactNode[],
  ): ReactNode[] => [`${artist} drew `, ...listOf(drawings), "."],
  artists: [
    {
      name: "Cathelineau",
      drawings: [
        {
          title: "Bad Gnome",
          href: "https://game-icons.net/1x1/cathelineau/bad-gnome.html",
        },
      ],
    },
    {
      name: "Lorc",
      drawings: [
        {
          title: "Gluttonous Smile",
          href: "https://game-icons.net/1x1/lorc/gluttonous-smile.html",
        },
        {
          title: "Ifrit",
          href: "https://game-icons.net/1x1/lorc/ifrit.html",
        },
        {
          title: "Daemon Skull",
          href: "https://game-icons.net/1x1/lorc/daemon-skull.html",
        },
      ],
    },
    {
      name: "Delapouite",
      drawings: [
        {
          title: "Troglodyte",
          href: "https://game-icons.net/1x1/delapouite/troglodyte.html",
        },
        {
          title: "Metroid",
          href: "https://game-icons.net/1x1/delapouite/metroid.html",
        },
      ],
    },
  ],
  artSource: "https://game-icons.net",
  artSourceName: "game-icons.net",
  artLicense: "Creative Commons Attribution 3.0 Unported License",
} as const;

export { CREDITS_COPY };
