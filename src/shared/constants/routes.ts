const PAGE_ADDRESS_HEADER = "x-pb-page-address";

const SIGN_IN_PATH = "/login";

const HOME_PATH = "/";
const GOALS_PATH = "/goals";
const GOALS_SEGMENT = "goals";
const NEW_GOAL_SEGMENT = "new";
const NEW_GOAL_PATH = "/goals/new";
const FIGHT_PATH = "/fight";
// Short, because people read it aloud and type it from a stream.
const SKIRMISHES_PATH = "/s";
const STORE_PATH = "/store";
const SETTINGS_PATH = "/settings";
const CREDITS_PATH = "/credits";

const SIGN_UP_PATH = "/signup";

const SIGN_IN_LINK_PATH = "/login/link";
const SIGN_IN_DESTINATION_PARAMETER = "next";
// Chooses only what a link that no longer works says. The token alone decides
// what a link opens.
const LINK_KIND_PARAMETER = "kind";
const INVITATION_LINK_KIND = "invitation";

export {
  CREDITS_PATH,
  FIGHT_PATH,
  GOALS_PATH,
  GOALS_SEGMENT,
  HOME_PATH,
  INVITATION_LINK_KIND,
  LINK_KIND_PARAMETER,
  NEW_GOAL_PATH,
  NEW_GOAL_SEGMENT,
  PAGE_ADDRESS_HEADER,
  SETTINGS_PATH,
  SIGN_IN_DESTINATION_PARAMETER,
  SIGN_IN_LINK_PATH,
  SIGN_IN_PATH,
  SIGN_UP_PATH,
  SKIRMISHES_PATH,
  STORE_PATH,
};
