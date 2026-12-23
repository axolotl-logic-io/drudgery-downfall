// The app's addresses and the parameters carried with them.
const PAGE_ADDRESS_HEADER = "x-pb-page-address";

// Where a visitor without a session is sent.
const SIGN_IN_PATH = "/login";

// Home is the signed-in landing destination.
const HOME_PATH = "/";
const GRIMOIRES_PATH = "/grimoires";
const GRIMOIRES_SEGMENT = "grimoires";
const BADLANDS_PATH = "/badlands";
const PROFILE_PATH = "/profile";
const SETTINGS_PATH = "/settings";
const CREDITS_PATH = "/credits";

// Where someone without an account asks for a link that creates one.
const SIGN_UP_PATH = "/signup";

// The page a sign-in link opens, and the parameter naming where signing in
// leads, when not home, which the sign-in page's address carries too.
const SIGN_IN_LINK_PATH = "/login/link";
const SIGN_IN_DESTINATION_PARAMETER = "next";

export {
  BADLANDS_PATH,
  CREDITS_PATH,
  GRIMOIRES_PATH,
  GRIMOIRES_SEGMENT,
  HOME_PATH,
  PAGE_ADDRESS_HEADER,
  PROFILE_PATH,
  SETTINGS_PATH,
  SIGN_IN_DESTINATION_PARAMETER,
  SIGN_IN_LINK_PATH,
  SIGN_IN_PATH,
  SIGN_UP_PATH,
};
