# Home

The conventions for these cases are in [the index](README.md#conventions).

## use_case_home_streaks

The user sees, and keeps up, every recurring task's streak in one place.

- **Prerequisites:** a signed-in user.
- **Steps:**
  - They open Home: the site's address with no path, or Home in the site panel. Signing in lands there.
  - They check off a square for a task in any of the last seven days, weeks or months, or uncheck one.
  - They follow a grimoire's name.
- **Outcome:** Home starts with a centered row of links to the Library, the Timer and the Badlands, each with its icon. On a phone the three links still fit on one line. A quiet rule, a thin line that fades at both ends, separates the links from **Pinned**, which shows the sections the user pinned as cards ([`use_case_home_pins`](#use_case_home_pins)). The cadence cards (**Daily Tasks**, **Weekly Tasks** and **Monthly Tasks**) say “Resets at midnight”, “Resets Sunday at midnight” and “Resets the 1st of each month”, respectively. Each resets in the grimoire owner’s time zone. Each section lists each Active grimoire open to them that has a recurring task of that cadence, oldest first. Each grimoire's name links to it. Each of those tasks has a row: a square for each of the last seven periods, up to the one that holds the newest grimoire day among the grimoires, and its streak in days, weeks or months. Every section has the same columns, so they line up. A day's column is named by its weekday and day of the month, and today's by Today; a week's by its Sunday, such as "Sun 22" over "Nov"; and a month's by its name. The current period's column stands out. A square is filled when someone checked off the task in that period, and empty when not. Checking off a square in the grimoire's current period checks off the task itself, as in its passage, and earns its experience. Checking off a square in an earlier period adds a check-off for that period that counts as made in it: it takes back the period's damage for anyone in a fight and earns experience at the end of the period. It hits their monster if they were fighting it then and the task is in scope ([`use_case_health`](health.md#use_case_health)). Unchecking one takes back every check-off in that period, with its hits and experience, and the period's damage returns. The streak follows either change, which shows at once and stays after a reload. A period that ended before the task was added has a dashed square and can still be checked off: it earns experience, and has no damage to take back or monster to hit. A period that starts after its grimoire's today can't be checked off. Screen readers announce each square's task and period, and whether it is checked off. On a phone each task's name sits above its squares, with its streak beside them, and nothing scrolls sideways.
- **Variations:**
  - If the grimoire's period ends between opening Home and checking a square, the check-off still belongs to the selected period.
  - One-off tasks are available in their grimoire passages.
  - An empty section says “No daily tasks yet.”, “No weekly tasks yet.” or “No monthly tasks yet.” in place of the grid.
  - If a task passage is available, each section ends with its add button. See [`use_case_home_add_recurring_task`](#use_case_home_add_recurring_task).
  - A member sees the shared grimoire's streaks too, with days in the owner's time zone.
  - A grimoire that isn't open to them never shows, and its days can't be changed from Home.
- **Next:**
  - [`use_case_daily_streaks`](tasks.md#use_case_daily_streaks): see how a recurring task’s streak is counted.
  - [`use_case_view_library`](library-and-grimoires.md#use_case_view_library): go to the Library, which sits under Home.
  - [`use_case_home_pins`](#use_case_home_pins): choose which sections Home shows, and arrange them.
  - [`use_case_home_prophecies`](#use_case_home_prophecies): see prophecies coming up.

## use_case_home_pins

The user chooses which Home sections show, and arranges them.

- **Prerequisites:** a signed-in user.
- **Steps:**
  - They open Home.
  - In **All sections**, they choose a section's pin, named such as "Pin Coming Up".
  - They drag a pinned card by its handle above, below or beside another card, or focus its handle and use Up or Down to move it one place in reading order.
  - They choose a pinned card's filled pin, named such as "Unpin Weekly Tasks".
- **Outcome:** under the links, **Pinned** shows the pinned sections as cards, with how many there are and, with more than one, "drag to arrange". Each card's heading row has a handle, the section's glyph, its name, its detail and a filled pin. The detail is their circle of experience for **Health and experience**, their monster's name or "No fight" for **Badlands fight**, how many activities are scheduled today for **Today’s activities**, when its periods reset for a cadence, or how many prophecies it holds for **Coming Up**. Pinning adds a card at the end of **Pinned** and fills the section's pin in **All sections**. A drop above or below another card puts the dragged card in its own row. A drop to the left or right pairs the two cards. On a wide screen, each row holds one full-width card or two side by side. On a narrow screen, cards stack in reading order. Under an ornamented rule, **All sections** lists **Health and experience**, **Badlands fight**, **Today’s activities**, **Daily Tasks**, **Weekly Tasks**, **Monthly Tasks** and **Coming Up**. Each row has a pin, the section's glyph, its name, what it shows and its size: their circle of experience, their monster's name or "No fight", how many activities are scheduled today, how many recurring tasks of that cadence there are, or how many prophecies are coming up. Changes show at once and persist after a reload, on any device.
- **Variations:**
  - Nothing starts pinned. Until the user pins a section, or when the last card leaves **Pinned**, **Pinned** tells them to pin a section from **All sections**.
  - Unpinning a card removes it and moves focus to the section's pin in **All sections**.
  - If a change can't be saved, the cards return to their saved arrangement and the notification says so.
- **Next:**
  - [`use_case_home_streaks`](#use_case_home_streaks).
  - [`use_case_check_off_activity_tasks`](#use_case_check_off_activity_tasks).
  - [`use_case_home_prophecies`](#use_case_home_prophecies).

## use_case_home_add_recurring_task

The user adds a recurring task to a task passage from Home.

- **Prerequisites:** a task passage in an Active grimoire open to the user.
- **Steps:**
  - They choose **Add daily task**, **Add weekly task** or **Add monthly task** in the corresponding section: Daily Tasks, Weekly Tasks or Monthly Tasks.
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

## use_case_home_prophecies

The user sees every prophecy coming up in one place.

- **Prerequisites:** [`use_case_prophecies_passages`](passages.md#use_case_prophecies_passages), with a prophecy in an Active grimoire.
- **Steps:**
  - They open Home.
  - They follow a prophecy's grimoire name.
- **Outcome:** **Coming Up** lists every prophecy of today or later in the Active grimoires open to them, in one timeline in day order. Each row has the prophecy's leaf, its text and, under the text, how far off it is, such as "Today" or "in 3 days", and its grimoire's name, which links to the grimoire. A screen reader can identify each row by its text, full day, and grimoire. The calendar leaf gives the full day before the countdown. A prophecy on today is highlighted and its text is bold. Past prophecies never show. Each prophecy's today is its grimoire's, in the owner's time zone. On a phone a long text or grimoire name wraps, and nothing scrolls sideways.
- **Variations:**
  - With no prophecy coming up, **Coming Up** says to add prophecies to Life's Prophecies passage, or to a Prophecies passage in another Active grimoire.
  - If a Prophecies passage is available, **Coming Up** ends with its add button. See [`use_case_home_add_prophecy`](#use_case_home_add_prophecy).
  - A member sees the shared grimoire's prophecies too, with days in the owner's time zone.
  - A grimoire that isn't Active, or isn't open to them, never shows.
- **Next:**
  - [`use_case_home_add_prophecy`](#use_case_home_add_prophecy): add a prophecy without opening its grimoire.
  - [`use_case_prophecies_passages`](passages.md#use_case_prophecies_passages): add or change prophecies in their passage.

## use_case_home_add_prophecy

The user adds a prophecy to a Prophecies passage from Home.

- **Prerequisites:** a Prophecies passage in an Active grimoire open to the user.
- **Steps:**
  - They choose **Add prophecy** under **Coming Up**.
  - In the dialog, they type the prophecy's text in the focused field and choose a passage.
  - They choose **Add** or press Enter in the field.
  - In **Add prophecy to GRIMOIRE_NAME › PASSAGE_NAME**, they choose its day and choose **Add prophecy**.
- **Outcome:** the day step starts on the grimoire's today, with the text still editable. Once added, the prophecy appears in **Coming Up** in day order, if its day is today or later, and in its passage. The add follows the passage's text rules and earns 1 experience. The notification at the bottom names the added prophecy, its destination and its day and offers **Undo**. The dialog closes and focus returns to the add button. The passage menu shows Prophecies passages in every Active grimoire open to the user, including shared grimoires, as “GRIMOIRE_NAME › PASSAGE_NAME”. Grimoires are oldest first, with each grimoire's passages in their saved order. The menu starts on the passage of the newest prophecy the user added, if that passage is available. Otherwise it starts on Life's Prophecies passage, or the first available passage.
- **Variations:**
  - Cancel or Escape on the day step returns to the text field and keeps the draft.
  - A prophecy that the passage already has on that day, coming up, is refused in the dialog.
  - Escape or Cancel on the text step returns focus to the add button.
  - A user with no available Prophecies passages sees **Coming Up** without an add button.
- **Next:**
  - [`use_case_home_prophecies`](#use_case_home_prophecies).
  - [`use_case_prophecies_passages`](passages.md#use_case_prophecies_passages): change the prophecy's day in its passage.

## use_case_check_off_activity_tasks

The user checks off work for today's activities from Home.

- **Prerequisites:** [Schedule an activity](activities.md#use_case_schedule_activity) with a linked task passage on today's weekday.
- **Steps:**
  - The user opens Home and finds **Today’s activities**.
  - They check off a task or uncheck it.
- **Outcome:** Home shows today's activities by start time, each with its hours and the current tasks from its linked task passages. If several activities link to the same task passage, those tasks appear under the earliest of those activities. Checking off a task on Home changes it in its task passage, and the Home count updates. On a day with no scheduled activities, Home shows an empty state.
