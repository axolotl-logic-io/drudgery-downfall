# Activities

## use_case_schedule_activity

The user schedules work they already keep in their grimoires.

- **Prerequisites:** The user has a task passage in an Active grimoire open to them.
- **Steps:**
  - From **Activity schedule**, they choose **New activity** and enter a name.
  - They set the start and end dates and select the weekdays on which the activity takes place.
  - They link existing tasks, whole task passages, or both, then save the activity.
- **Outcome:** The activity appears in the schedule with its date range, weekdays, linked work and a color from the site's current theme. The week preview shows it on selected weekdays within the date range, including its start and end dates when their weekdays match.
- **Variations:**
  - The user can change the dates, weekdays or linked work through **Edit**. Editing keeps the activity's assigned color.
  - Selecting a day in the week preview shows that day's activities.
- **Next:**
  - [See the day's header color](#use_case_activity_header_color).
  - [Check off activity tasks on Home](home.md#use_case_check_off_activity_tasks).

## use_case_activity_header_color

The user sees the color of today's activity as they move between pages.

- **Prerequisites:** The user has [scheduled an activity](#use_case_schedule_activity).
- **Outcome:** The shared header uses the color of the first activity scheduled for today, in the user's time zone and current theme. The color follows the user as they navigate. When no activity is scheduled today, the header uses the theme's usual appearance.
