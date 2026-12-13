# Home

The conventions for these cases are in [the index](README.md#conventions).

## use_case_home_streaks

The user sees, and keeps up, every recurring task's streak in one place.

- **Prerequisites:** a signed-in user.
- **Steps:**
  - They open Home: the site's address with no path, or Home in the site panel. Signing in lands there.
  - They check off a square for a task in any of the last seven days, weeks or months, or uncheck one.
  - They follow a grimoire's name.
- **Outcome:** Home starts with a centered row of links to Grimoires, the Timer and the Badlands, each with its icon. On a phone the three links still fit on one line. Below them are their health and experience as two bars. During a solo Badlands fight, its Fight card appears below the bars. Next, Home always shows **Dailies**, **Weeklies** and **Monthlies**. Each section says when its period starts again. Each section lists each Active grimoire open to them that has a recurring task of that cadence, oldest first. Each grimoire's name links to it. Each of those tasks has a row: a square for each of the last seven periods, up to the one that holds the newest grimoire day among the grimoires, and its streak in days, weeks or months. Every section has the same columns, so they line up. A day's column is named by its weekday and day of the month, and today's by Today; a week's by its Monday, such as "Mon 23" over "Nov"; and a month's by its name. The current period's column stands out. A square is filled when someone checked off the task in that period, and empty when not. Checking off a square in the grimoire's current period checks off the task itself, as in its passage, and earns its experience. Checking off a square in an earlier period adds a check-off for that period that counts as made in it: it takes back the period's damage for anyone in a fight and earns experience at the end of the period. It hits their monster if they were fighting it then and the task is in scope ([`use_case_health`](health.md#use_case_health)). Unchecking one takes back every check-off in that period, with its hits and experience, and the period's damage returns. The streak follows either change, which shows at once and stays after a reload. A period that ended before the task was added has a dashed square and can still be checked off: it earns experience, and has no damage to take back or monster to hit. A period that starts after its grimoire's today can't be checked off. Screen readers announce each square's task and period, and whether it is checked off. The health and experience bars sit in a card with rounded corners, and so do any Fight card, each cadence and **Coming Up**. The bars' card follows the links directly. A rule separates each section after that from the next: the bars with any Fight card, each cadence, and **Coming Up**. The rules under the bars and any Fight card, and above **Coming Up**, are ornamented. The ones between the cadences are quiet: a thin line that fades at both ends. On a phone each task's name sits above its squares, with its streak beside them, and nothing passages sideways.
- **Variations:**
  - If the grimoire's period ends between opening Home and checking a square, the check-off still belongs to the selected period.
  - One-off tasks are available in their grimoire passages.
  - An empty section says “No daily tasks yet.”, “No weekly tasks yet.” or “No monthly tasks yet.” in place of the grid.
  - If a task passage is available, each section ends with its add button. See [`use_case_home_add_recurring_task`](#use_case_home_add_recurring_task).
  - A member sees the shared grimoire's streaks too, with days in the owner's time zone.
  - A grimoire that isn't open to them never shows, and its days can't be changed from Home.
- **Next:**
  - [`use_case_daily_streaks`](tasks.md#use_case_daily_streaks): see how a recurring task’s streak is counted.
  - [`use_case_view_quests`](quests.md#use_case_view_quests): go to Grimoires, which sits under Home.
  - `use_case_home_dates`: see dates below the recurring task grids.

## use_case_home_add_recurring_task

The user adds a recurring task to a task passage from Home.

- **Prerequisites:** a task passage in an Active grimoire open to the user.
- **Steps:**
  - They choose **Add daily task**, **Add weekly task** or **Add monthly task** in the corresponding section: Dailies, Weeklies or Monthlies.
  - In the dialog, they type the task in the focused field and choose a passage.
  - They can change how often the task repeats. The cadence starts on daily, weekly or monthly according to the section they opened it from. They can also choose **One-off**.
  - They choose **Add** or press Enter in the field.
- **Outcome:** a recurring task appears in the section for its chosen cadence and at the end of its passage with a repeat icon. A one-off task appears in its passage. The add follows the passage's text rules and earns 1 experience. The notification at the bottom names the added task and its destination and offers **Undo**. The dialog closes and focus returns to the add button. The passage menu shows task passages in every Active grimoire open to the user, including shared grimoires, as “QUEST_NAME › SCROLL_NAME”. Grimoires are oldest first, with each grimoire's passages in their saved order. The menu starts on the passage of the newest task of this cadence the user added, if that passage is available. Otherwise it starts on Life's Tasks passage, or the first available passage.
- **Variations:**
  - Escape or Cancel closes the dialog without adding and returns focus to the add button.
  - A refused add shows the problem and keeps the text.
  - A user with no available task passages sees the sections without add buttons.
- **Next:**
  - [`use_case_home_streaks`](#use_case_home_streaks).

## use_case_home_dates

The user sees every date coming up in one place.

- **Prerequisites:** [`use_case_date_lists`](lists.md#use_case_date_lists), with a date in an Active grimoire.
- **Steps:**
  - They open Home.
  - They follow a date's grimoire name.
- **Outcome:** below the recurring task grids, **Coming Up** lists every date of today or later in the Active grimoires open to them, in one timeline in day order. Each row has the date's leaf, its text and, under the text, how far off it is, such as "Today" or "in 3 days", and its grimoire's name, which links to the grimoire. A screen reader can identify each row by its text, full day, and grimoire. The calendar leaf gives the full day before the countdown. A date on today is highlighted and its text is bold. Past dates never show. Each date's today is its grimoire's, in the owner's time zone. On a phone a long text or grimoire name wraps, and nothing passages sideways.
- **Variations:**
  - With no date coming up, **Coming Up** says to add dates to Life's Dates passage, or to a Dates passage in another Active grimoire.
  - If a Dates passage is available, **Coming Up** ends with its add button. See [`use_case_home_add_date`](#use_case_home_add_date).
  - A member sees the shared grimoire's dates too, with days in the owner's time zone.
  - A grimoire that isn't Active, or isn't open to them, never shows.
- **Next:**
  - [`use_case_home_add_date`](#use_case_home_add_date): add a date without opening its grimoire.
  - [`use_case_date_lists`](lists.md#use_case_date_lists): add or change dates in their passage.

## use_case_home_add_date

The user adds a date to a Dates passage from Home.

- **Prerequisites:** a Dates passage in an Active grimoire open to the user.
- **Steps:**
  - They choose **Add scrit** under **Coming Up**.
  - In the dialog, they type the date's text in the focused field and choose a passage.
  - They choose **Add** or press Enter in the field.
  - In **Add scrit to QUEST_NAME › SCROLL_NAME**, they choose its day and choose **Add scrit**.
- **Outcome:** the day step starts on the grimoire's today, with the text still editable. Once added, the date appears in **Coming Up** in day order, if its day is today or later, and in its passage. The add follows the passage's text rules and earns 1 experience. The notification at the bottom names the added date, its destination and its day and offers **Undo**. The dialog closes and focus returns to the add button. The passage menu shows Dates passages in every Active grimoire open to the user, including shared grimoires, as “QUEST_NAME › SCROLL_NAME”. Grimoires are oldest first, with each grimoire's passages in their saved order. The menu starts on the passage of the newest date the user added, if that passage is available. Otherwise it starts on Life's Dates passage, or the first available passage.
- **Variations:**
  - Cancel or Escape on the day step returns to the text field and keeps the draft.
  - A date that the passage already has on that day, coming up, is refused in the dialog.
  - Escape or Cancel on the text step returns focus to the add button.
  - A user with no available Dates passages sees **Coming Up** without an add button.
- **Next:**
  - [`use_case_home_dates`](#use_case_home_dates).
  - [`use_case_date_lists`](lists.md#use_case_date_lists): change the date's day in its passage.
