# Activities

## use_case_schedule_activity

The user schedules work they already keep in their grimoires for a time of day that repeats every week. For example, morning chores from 8:00 AM to 12:00 PM, work from 12:00 PM to 8:00 PM, and relaxation from 8:00 PM to midnight. Activities are spells in a Schedule passage.

- **Prerequisites:** [`use_case_open_grimoire`](library-and-grimoires.md#use_case_open_grimoire) on an Active grimoire.
- **Steps:**
  - Under All passages on Overview, they choose **New passage**, choose **Schedule**, name the passage and create it.
  - On the passage's page, they type the activity's name in the search box and choose **Add** or press Enter. The **Add activity** dialog opens with that name. A pinned Schedule passage's **Add** on Overview opens the same dialog.
  - They set the start and end times and select the weekdays on which the activity takes place. To end the activity at midnight, they choose 12:00 AM as its end time.
  - Optional: they link existing tasks, whole task passages, or both. The choices cover the Active grimoires open to them.
  - They choose **Add activity**.
- **Outcome:** The activity appears in the passage with its hours and weekdays under its name, and a dot in its color from the site's current theme. The passage lists its activities by start time, and they can't be dragged into another order. An activity runs from its start time until its end time, so one that ends at 12:00 PM and one that starts at 12:00 PM don't overlap. Everyone in the grimoire shares the passage. Each person's header and Home use the Schedule passages in the Active grimoires open to them.
- **Variations:**
  - The user can change the name, times, weekdays or linked work through the activity's name or **Edit activity** in its menu. Editing keeps the activity's color and links to work outside the editor's Active grimoires. Undo reverses the change.
  - **Remove** in the menu removes the activity. An activity can't be split or moved, and a Schedule passage can't change to another kind.
  - The dialog refuses an activity with no weekday, and an end time at or before the start time other than midnight. It keeps the draft and says why.
- **Next:**
  - [See the current activity in the header](#use_case_activity_header_color).
  - [Check off activity tasks on Home](home.md#use_case_check_off_activity_tasks).

## use_case_activity_header_color

The user sees the color of the activity taking place now as they move between pages.

- **Prerequisites:** The user has [scheduled an activity](#use_case_schedule_activity).
- **Outcome:** The shared header shows the name and color of the activity taking place now, in the user's time zone and current theme. When activities overlap, it uses the one that started first. When they start together, it uses the first by grimoire, then by passage, then by place in the passage. The color follows the user as they navigate, and changes on the next page they open after an activity ends. When no activity is taking place, the header uses the theme's usual appearance.
