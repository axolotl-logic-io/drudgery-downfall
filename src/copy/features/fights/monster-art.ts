// Who drew the monsters, for the credits in the Badlands and on the Credits
// page.
const MONSTER_ART_SOURCE = "https://game-icons.net";
const MONSTER_ART_SOURCE_NAME = "game-icons.net";

const MONSTER_ARTISTS = [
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
] as const;

// British English puts no comma before "and".
const MONSTER_ARTIST_NAMES: string = new Intl.ListFormat("en-GB").format(
  MONSTER_ARTISTS.map(({ name }) => name),
);

export {
  MONSTER_ART_SOURCE,
  MONSTER_ART_SOURCE_NAME,
  MONSTER_ARTIST_NAMES,
  MONSTER_ARTISTS,
};
