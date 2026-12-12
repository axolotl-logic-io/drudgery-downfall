# Installed app

The conventions for these cases are in [the index](README.md#conventions).

## use_case_install_app

The user puts drudgery's downfall on their phone's Home Screen and opens it like an app.

- **Prerequisites:** none.
- **Steps:**
  - The user opens the site on their phone: in Chrome on Android, or in Safari on an iPhone.
  - The user installs it: **Install app** in Chrome's menu, or **Add to Home Screen** in Safari's Share menu.
  - The user opens drudgery's downfall from its icon on their Home Screen.
- **Outcome:** their Home Screen shows the app icon with the name "drudgery's downfall". It opens at the landing page in a window of its own, with no address bar, which takes them to sign in when the user isn't signed in. The manifest uses the default light background for the splash screen. The browser's bar uses the default light or dark background according to the phone's setting. Every page comes from the site, as in the browser: nothing the user sees is an old saved copy.
