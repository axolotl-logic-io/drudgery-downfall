# Timer

The conventions for these cases are in [the index](README.md#conventions). The Timer is a destination of its own in the site panel's Places, apart from every grimoire. A timer repeats a work period and a break period forever from a fixed start. A global timer link holds the durations and a start of 0. An account’s timer URL follows its current timer. A Stream URL adds a theme for a browser source. Anyone may open the Timer and its links without signing in.

## use_case_timer_start

- **Intent:** Start a personal timer for a chosen work and break length.
- **Prerequisites:** They sign in to start a personal timer. Signed-out visitors can use setup to join a global timer.
- **Steps:**
  - They open Timer from the site panel, or open `/timer` when signed out. If they already have a current timer, they choose **Start new timer** in Timer preferences to open setup.
  - In the Timer setup card, they open each length picker and choose a preset or type their own whole number of minutes. Typing filters the list as they go.
  - They choose Start once both lengths are valid. Typed minutes work directly, including when they skip choosing an option from the list.
- **Outcome:** Work for offers 10, 15, 25, 30, 45, 50, 60 and 120 minutes, and Break for offers 3, 5, 10, 15, 25, 30, 45, 50, 60 and 120 minutes, shortest first; the Timer in the grimoire panel offers the same. A tab that has shown no timer offers 50 minutes of work and 10 of break. Start begins a work period and opens the account’s timer at `/timer/user/ACCOUNT_ID`. Setup stays visible with the trail band's loading indicator until the running timer is ready. The running timer shows the time left from the chosen start. An hourglass drains in Ivory Vellum; a large ring fills in the darker appearances. The period's name, Work or Break, and the time left, as MM:SS or from an hour HH:MM:SS, accompany the illustration. The Timer page centers the running timer and scales its illustration to fit the available width and height with padding. The timer moves between work and break by itself. A running Timer page has Timer preferences. The separate setup page has a Timer panel with the same controls as the grimoire panel.
- **Next:**
  - [`use_case_timer_follow_cycle`](#use_case_timer_follow_cycle): work and rest by the timer.
  - [`use_case_timer_join_link`](#use_case_timer_join_link): share the account’s timer URL so someone else can follow its countdown.

## use_case_timer_join_link

- **Intent:** Follow the same work and break schedule as someone else.
- **Prerequisites:** Someone shared their account’s timer URL or a global timer link.
- **Steps:**
  - They open the link, signed in or out.
- **Outcome:** An account timer URL shows that account’s countdown to every visitor and follows the account when it changes schedules. A global timer link always shows the schedule named by its durations. For example, `/timer/52/7/0` opens the global timer for 52 minutes of work and a 7-minute break. Durations are whole numbers from 1 up, written in digits. Leading zeros are allowed. An invalid link, including an old schedule link with a nonzero start, offers Timer setup. Opening a link leaves the visitor’s current timer unchanged.
- **Next:**
  - [`use_case_timer_follow_cycle`](#use_case_timer_follow_cycle): follow the cycle.
  - [`use_case_timer_return_to_setup`](#use_case_timer_return_to_setup): leave it for another schedule.

## use_case_timer_join_global

- **Intent:** Join a common schedule without arranging a start time.
- **Prerequisites:** None. Anyone can view a global timer. Signing in saves it as the account’s current timer when joined.
- **Steps:**
  - They open Timer setup, choose the lengths and choose Join global timer.
- **Outcome:** they join the schedule that everyone choosing the same lengths shares, which started at the Unix epoch, so they may join partway through work or a break. The setup page explains this beside the button. The timer opens at `/timer/WORK/BREAK/0`. It continues from its current period, and different lengths open a different global schedule.
- **Next:**
  - [`use_case_timer_follow_cycle`](#use_case_timer_follow_cycle): follow the cycle.

## use_case_timer_follow_cycle

- **Intent:** Know when to work and when to rest with as little attention as possible.
- **Prerequisites:** [`use_case_timer_start`](#use_case_timer_start), [`use_case_timer_join_link`](#use_case_timer_join_link) or [`use_case_timer_join_global`](#use_case_timer_join_global).
- **Steps:**
  - They read the period and the countdown, and may leave the tab in the background or let the device sleep, then come back.
- **Outcome:** at exactly the end of work the timer shows Break with the whole break left, and at exactly the end of the break Work with the whole work period left; the ring starts empty or the hourglass resets with a full upper bowl each time. Coming back after missed periods shows the current period and time left at once, without replaying the ones missed. A screen reader hears the period's name as each one begins, not every second. With Timer sounds on, as they are at first, a falling harp plays as each break begins and a low bell as each work period begins, in a background tab too. A period that began more than a minute before the timer shows it plays nothing, so coming back never replays missed periods, and neither does the period the timer opens in. The timer writes no message, completes no step, adds no spell, sends no notification and makes no model request.
- **Next:**
  - [`use_case_timer_return_to_setup`](#use_case_timer_return_to_setup): change the timer.
  - [`use_case_choose_sounds`](appearance.md#use_case_choose_sounds): switch the timer's sounds off or on.

## use_case_timer_return_to_setup

- **Intent:** Leave a timer and choose another schedule.
- **Prerequisites:** an open timer.
- **Steps:**
  - They open Timer preferences and press **Start new timer**.
  - They may change the lengths and start again.
- **Outcome:** on phones, Start new timer closes the drawer. Setup offers the lengths of the timer last shown in this browser tab. Each tab or device remembers its own lengths. If a remembered length isn't in its menu, the menu inserts it in order, such as 7 minutes between 5 and 10, and selects it for Start and Join global timer. A new Start saves a new schedule at the same account timer URL. Account timer links and Stream URLs already shared show the new schedule. Global timer links keep the schedule named in their URL.
- **Next:**
  - [`use_case_timer_start`](#use_case_timer_start) or [`use_case_timer_join_global`](#use_case_timer_join_global): begin another timer.

## use_case_timer_choose_appearance

- **Intent:** Choose a site appearance and its paired timer illustration without changing the timer schedule.
- **Prerequisites:** the Timer is open, signed in or not.
- **Steps:**
  - They open the left site panel.
  - They choose Ivory Vellum, Soot & Brass or Espresso Leather.
- **Outcome:** the site and timer change appearance together immediately, using the same preference as the left panel and Settings. The browser remembers the site appearance across timer links and reloads. Ivory Vellum uses the scribe’s hourglass, with the countdown beside it on desktop and below it on phones; the darker appearances retain their dials. The schedule and shared link stay unchanged. On phones, the site panel opens as a modal drawer with keyboard focus kept inside; Escape closes it and returns focus to the opening button. On wide screens it docks on the left. Navigating closes the site panel at any screen width.
- **Next:**
  - [`use_case_timer_link_theme`](#use_case_timer_link_theme): choose a theme for one Timer link.

## use_case_timer_copy_link

- **Intent:** Share the timer on the page.
- **Prerequisites:** An account timer or a global timer page is open, signed in or out.
- **Steps:**
  - They open Timer preferences and choose **Copy link**, or copy the browser’s address.
- **Outcome:** Both methods share the account or global timer on the page, including when someone who has a timer of their own is visiting another account’s timer. Copy link keeps the theme and leaves out the parameter that opens Timer preferences. A notification reports the copy outcome. On their own timer, a signed-in user can also choose **Make Stream URL** to select a theme.

## use_case_timer_stream_url

- **Intent:** Share the account’s current timer with someone or add it to a stream as a browser source.
- **Prerequisites:** The user is signed in to get their Stream URL. Anyone with the link can visit it.
- **Steps:**
  - They open Timer from the site panel.
  - In Timer preferences on the right, they choose **Make Stream URL** and choose a theme.
  - They copy the Stream URL to share or paste into an OBS Browser Source, or choose **Open shared timer** to visit it.
- **Outcome:** The Stream URL opens the account’s shared timer in the chosen theme. It shows the same countdown whether the visitor is signed out or signed in to another account. The link stays the same when the account starts another timer, and open pages switch to the new schedule. Before the first start, the shared page says the timer hasn’t started yet. The shared page shows the current schedule and leaves the account’s sprint words and timer history private. The visitor can use **Your timer** in Timer preferences while the shared countdown keeps running. The notification bar says whether the URL copied. The close button, Escape, or a click outside closes the dialog and returns focus to Make Stream URL.

## use_case_timer_link_theme

- **Intent:** Open a running Timer in a theme for that visit.
- **Steps:**
  - The user adds `theme=ivory-vellum` for Ivory Vellum, `theme=soot-brass` for Soot & Brass, or `theme=espresso-leather` for Espresso Leather to a running Timer link.
  - They open the link. They can combine the theme with `mode=focus`, as in `?mode=focus&theme=espresso-leather`.
  - They leave the Timer or return to the link using browser history.
- **Outcome:** The link sets the page's palette and timer illustration while its address is open. A page without a valid override uses the browser's saved theme. Returning to the link restores its override.

## use_case_timer_grimoire_panel

- **Steps:** Open the grimoire panel. On an Essay page, choose its **Timer** tab. Set **Work for** and **Break for**, then choose **Start**.
- **Outcome:** The grimoire panel shows the timer's phase and countdown. It shows the Timer directly on Overview, Members and non-Essay Passage pages. On a phone the panel opens as a drawer.

## use_case_current_timer

- **Intent:** Follow the same timer across the site and on another device.
- **Prerequisites:** The user is signed in.
- **Steps:**
  - Start a timer from the Timer page or a right-side panel, or join a global timer.
  - Open **Timer** from the site panel, open another page with a Timer panel, or open a Focus URL while signed in to the same account.
- **Outcome:** The account keeps one current timer. Opening Timer from the site panel leads to setup until there is a current timer. It then opens the account timer URL for a personal timer or the global timer link for a global timer. Right-side panels and the account timer URL follow the current timer across devices. A global Focus URL shows its named global schedule, and an account Focus URL follows the named account. Right-side panels start closed when the user opens the Timer from the site panel or visits another page directly. On pages without the grimoire panel or Timer preferences, the Timer panel shows the countdown and setup directly.
