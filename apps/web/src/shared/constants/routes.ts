// The app's addresses and the parameters carried with them.
const PAGE_ADDRESS_HEADER = "x-pb-page-address";

// Where a visitor without a session is sent.
const SIGN_IN_PATH = "/login";

// Home is the signed-in landing destination.
const HOME_PATH = "/";
const GRIMOIRES_PATH = "/grimoires";
const GRIMOIRES_SEGMENT = "grimoires";

// The page a sign-in link opens, and its parameter naming where continuing
// leads, when not home.
const SIGN_IN_LINK_PATH = "/login/link";
const SIGN_IN_DESTINATION_PARAMETER = "next";

export {
  GRIMOIRES_PATH,
  GRIMOIRES_SEGMENT,
  HOME_PATH,
  PAGE_ADDRESS_HEADER,
  SIGN_IN_DESTINATION_PARAMETER,
  SIGN_IN_LINK_PATH,
  SIGN_IN_PATH,
};
