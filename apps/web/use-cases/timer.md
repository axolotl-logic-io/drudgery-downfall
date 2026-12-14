# Timer

<<<<<<< HEAD
The conventions for these cases are in [the index](README.md#conventions). The Timer is a destination of its own in the site panel's Places, apart from every grimoire. A timer repeats a work period and a break period forever from a fixed start. A schedule link holds the durations and the start. A Stream URL opens an account’s current timer. Anyone may open the Timer and its links without signing in.
=======
The conventions for these cases are in [the index](README.md#conventions). The Timer is a destination of its own in the site panel's Places, apart from every grimoire. A timer repeats a work period and a break period forever from a fixed start. Its link holds only the durations and the start, so following it reaches no grimoire or passage. Anyone may open the Timer and its links without signing in.
>>>>>>> f98e8f63bc238ecac98140dcdd91a9164f0b2237

## use_case_timer_start

- **Intent:** Work for a chosen length of time and then take a break.
- **Prerequisites:** none. They need not be signed in.
- **Steps:**
  - They open Timer from the site panel, or open `/timer` when signed out. If they already have a current timer, they choose **Start new timer** in Timer preferences to open setup.
  - In the Timer setup card, they open each length picker and choose a preset or type their own whole number of minutes. Typing filters the list as they go.
  - They choose Start once both lengths are valid. Typed minutes work directly, including when they skip choosing an option from the list.
<<<<<<< HEAD
- **Outcome:** Work for offers 10, 15, 25, 30, 45, 50, 60 and 120 minutes, and Break for offers 3, 5, 10, 15, 25, 30, 45, 50, 60 and 120 minutes, shortest first; the Timer in the grimoire panel offers the same. A tab that has shown no timer offers 50 minutes of work and 10 of break. Start starts the work period and opens the timer's link. Setup stays visible with the trail band's loading indicator until the running timer is ready. The running timer shows the time left from the chosen start. An hourglass drains in Ivory Vellum; a large ring fills in the darker appearances. The period's name, Work or Break, and the time left, as MM:SS or from an hour HH:MM:SS, accompany the illustration. The Timer page centers the running timer and scales its illustration to fit the available width and height with padding. The timer moves between work and break by itself. A running Timer page has Timer preferences. The separate setup page has a Timer panel with the same controls as the grimoire panel.
=======
- **Outcome:** Work for offers 10, 15, 25, 30, 45, 50, 60 and 120 minutes, and Break for offers 3, 5, 10, 15, 25, 30, 45, 50, 60 and 120 minutes, shortest first; the Timer in the grimoire panel offers the same. A tab that has shown no timer offers 50 minutes of work and 10 of break. Start starts the work period and opens the timer's link. Setup stays visible with the trail band's loading indicator until the running timer is ready. The running timer shows the time left from the chosen start. An hourglass drains in Ivory Vellum; a large ring fills in the darker appearances. The period's name, Work or Break, and the time left, as MM:SS or from an hour HH:MM:SS, accompany the illustration. The Timer page centers the running timer and scales its illustration to fit the available width and height with padding. The timer moves between work and break by itself. Setup has no Timer preferences panel, since it has no timer to share yet; the running timer has one.
>>>>>>> f98e8f63bc238ecac98140dcdd91a9164f0b2237
- **Next:**
  - [`use_case_timer_follow_cycle`](#use_case_timer_follow_cycle): work and rest by the timer.
  - [`use_case_timer_join_link`](#use_case_timer_join_link): share the page's link so someone else follows the same schedule.

## use_case_timer_join_link

- **Intent:** Follow the same work and break schedule as someone else.
- **Prerequisites:** someone shared a timer's link with them ([`use_case_timer_start`](#use_case_timer_start) or [`use_case_timer_join_global`](#use_case_timer_join_global)).
- **Steps:**
  - They open the link, at any time after the timer began, signed in or not.
- **Outcome:** The link shows its schedule's current period and time left. A signed-in user with a current timer sees their account's schedule instead. A signed-out visitor sees the same timer and Copy link in Timer preferences, with no sign-in first. A link may name any whole number of minutes from 1 up for either period, written in digits, such as `/timer/52/7/START_MS` for 52 minutes of work and a 7-minute break, where `START_MS` is the start in milliseconds since the Unix epoch; leading zeros are allowed, so `05` means 5. Such a timer runs, plays its sounds and copies its link like one with the menus' lengths. A link that doesn't name a timer, such as one with a missing part, a length of 0, a length that isn't all digits (such as `-5`, `2.5` or `ten`), a length too long for the timer to work out, or a start more than a minute ahead of their clock, says so and offers the way to set up a timer, with no countdown. Opening a link changes no one else's timer.
- **Next:**
  - [`use_case_timer_follow_cycle`](#use_case_timer_follow_cycle): follow the cycle.
  - [`use_case_timer_return_to_setup`](#use_case_timer_return_to_setup): leave it for another schedule.

## use_case_timer_join_global

- **Intent:** Join a common schedule without arranging a start time.
- **Prerequisites:** the user is signed in ([`use_case_sign_in_by_link`](accounts.md#use_case_sign_in_by_link)).
- **Steps:**
  - They open Timer setup, choose the lengths and choose Join global timer.
- **Outcome:** they join the schedule that everyone choosing the same lengths shares, which started at the Unix epoch, so they may join partway through work or a break. The setup page explains this beside the button. Joining restarts nothing, and different lengths make a different global schedule.
- **Next:**
  - [`use_case_timer_follow_cycle`](#use_case_timer_follow_cycle): follow the cycle.

## use_case_timer_follow_cycle

- **Intent:** Know when to work and when to rest with as little attention as possible.
- **Prerequisites:** [`use_case_timer_start`](#use_case_timer_start), [`use_case_timer_join_link`](#use_case_timer_join_link) or [`use_case_timer_join_global`](#use_case_timer_join_global).
- **Steps:**
  - They read the period and the countdown, and may leave the tab in the background or let the device sleep, then come back.
- **Outcome:** at exactly the end of work the timer shows Break with the whole break left, and at exactly the end of the break Work with the whole work period left; the ring starts empty or the hourglass resets with a full upper bowl each time. Coming back after missed periods shows the current period and time left at once, without replaying the ones missed. A screen reader hears the period's name as each one begins, not every second. With Timer sounds on, as they are at first, a falling harp plays as each break begins and a low bell as each work period begins, in a background tab too. A period that began more than a minute before the timer shows it plays nothing, so coming back never replays missed periods, and neither does the period the timer opens in. The timer writes no message, completes no step, adds no list item, sends no notification and makes no model request.
- **Next:**
  - [`use_case_timer_return_to_setup`](#use_case_timer_return_to_setup): change the timer.
  - [`use_case_choose_sounds`](appearance.md#use_case_choose_sounds): switch the timer's sounds off or on.

## use_case_timer_return_to_setup

- **Intent:** Leave a timer and choose another schedule.
- **Prerequisites:** an open timer.
- **Steps:**
  - They open Timer preferences and choose Start new timer.
  - They may change the lengths and start again.
- **Outcome:** on phones, Start new timer closes the drawer. Setup offers the lengths of the timer last shown in this browser tab. Each tab or device remembers its own lengths. If a remembered length isn't in its menu, the menu inserts it in order, such as 7 minutes between 5 and 10, and selects it for Start and Join global timer. A new Start makes a new schedule with a new link. Schedule links already shared keep their original schedule. The account’s Stream URL shows the new current timer.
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

- **Intent:** Share the current schedule.
- **Prerequisites:** a running timer is open, signed in or not.
- **Steps:**
  - They open Timer preferences and choose Copy link.
- **Outcome:** Timer preferences shows Start new timer first. Below it, a Share group holds Copy link. For an account, the group also offers Make Stream URL on its own row. A Sounds group with the Timer sounds switch ([`use_case_choose_sounds`](appearance.md#use_case_choose_sounds)) comes last. The order and rows are the same in the drawer and the docked panel. On wide screens, the Timer and breadcrumbs make room for Timer preferences. The panel starts closed. A click beside it leaves it docked. Copy link copies the schedule shown on the page. The notification bar says whether the link copied and announces the result to a screen reader. A failed copy leaves the countdown running.

## use_case_timer_stream_url

- **Intent:** Share the account’s current timer with someone or add it to a stream as a browser source.
- **Prerequisites:** The user is signed in to get their Stream URL. Anyone with the link can visit it.
- **Steps:**
  - They open Timer from the site panel.
  - In Timer preferences on the right, they choose **Make Stream URL** and choose a theme.
  - They copy the Stream URL to share or paste into an OBS Browser Source, or choose **Open shared timer** to visit it.
- **Outcome:** The Stream URL opens the account’s shared timer in the chosen theme. It shows the same countdown whether the visitor is signed out or signed in to another account. The link stays the same when the account starts another timer, and open pages switch to the new schedule. Before the first start, the shared page says the timer hasn’t started yet. The shared page shows the current schedule and leaves the account’s sprint words and timer history private. The visitor can open their own Timer in the right-side panel while the shared countdown keeps running. The notification bar says whether the URL copied. The close button, Escape, or a click outside closes the dialog and returns focus to Make Stream URL.

## use_case_timer_link_theme

- **Intent:** Open a running Timer in a theme for that visit.
- **Steps:**
  - The user adds `theme=light` for Ivory Vellum, `theme=soot-brass` for Soot & Brass, or `theme=dark` for Espresso Leather to a running Timer link.
  - They open the link. They can combine the theme with `mode=focus`, as in `?mode=focus&theme=dark`.
  - They leave the Timer or return to the link using browser history.
- **Outcome:** The link sets the page's palette and timer illustration while its address is open. A page without a valid override uses the browser's saved theme. Returning to the link restores its override.

## use_case_timer_header

- **Prerequisites:** `use_case_current_timer`.
- **Steps:** Start a timer, then go to another page of the site.
- **Outcome:** The site's header shows the current timer's phase and time remaining, kept small so the page's own content leads. During Work it also shows the current sprint's words so far, and during Break the words of the sprint just ended, such as _Break · 4:12 · +212 words_, when the user has an essay, as [`use_case_sprint_words`](essays.md#use_case_sprint_words) describes. It follows the schedule without a reload, and choosing it opens the Timer page. The account keeps following the schedule until the user starts another or joins a global timer. On a phone it fits the header without pushing the page sideways, and a screen reader hears the phase change, not every second.

## use_case_timer_quest_panel

<<<<<<< HEAD
- **Steps:** Open the grimoire panel. On an Essay page, choose its **Timer** tab. Set **Work for** and **Break for**, then choose **Start**.
- **Outcome:** The grimoire panel shows the timer's phase and countdown. It shows the Timer directly on Overview, Members and non-Essay Passage pages. On a phone the panel opens as a drawer.

## use_case_current_timer

- **Intent:** Follow the same timer across the site and on another device.
- **Prerequisites:** The user is signed in.
- **Steps:**
  - Start a timer from the Timer page or a right-side panel, or join a global timer.
  - Open **Timer** from the site panel, open another page with a Timer panel, or open a Focus URL while signed in to the same account.
- **Outcome:** The account keeps one current timer. The Timer page, right-side panels, header and Focus URLs follow that schedule. The Timer page opens setup until the account has a current timer. Starting another timer updates open views on other devices. Right-side panels start closed. On pages without the grimoire panel or Timer preferences, the Timer panel shows the countdown and setup directly.
=======
- **Steps:** Open the grimoire panel on a grimoire and choose its Timer tab. Set Work for and Break for, then choose Start.
- **Outcome:** The phase and countdown run on the grimoire panel's Timer tab, using the site's selected appearance and the Timer page's schedule rules. On a phone the panel opens as a drawer.
>>>>>>> f98e8f63bc238ecac98140dcdd91a9164f0b2237
