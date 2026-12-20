# Drudgery's Downfall glossary

Use these terms in code, copy, prompts, docs and issues so the same words describe the same behavior. Use the full term on first mention and in standalone labels. Shorten it when the surrounding text makes the meaning clear. For workflows and examples, see the [web use cases](../apps/web/use-cases/README.md).

## Grimoires and sharing

### Library

The page at `/library` where the user finds a grimoire, passage or spell. Unanswered invitations appear above its search box. **Pinned** shows the user's pinned grimoires, and **All grimoires** lists the grimoires open to them in order of newest activity. **Show deleted grimoires** reveals deleted grimoires in that table. [Library use case](../apps/web/use-cases/library-and-grimoires.md#use_case_view_library)

### Grimoire

A workspace for something the user wants to learn, make or do, or for their daily work. A grimoire has an owner, a status and its passages. Spells belong to the grimoire's passages. Users can find grimoires open to them in the Library and open each grimoire on Overview. [Grimoire use cases](../apps/web/use-cases/library-and-grimoires.md)

### Grimoire template

A built-in choice that supplies the starting passages and spells for a grimoire. **Starter** gives the grimoire a Tasks passage with three one-off tasks, an empty Ideas passage and an empty Prophecies passage. **Blank** starts with no passages. Choosing a template leaves Life as it is. [New grimoire use case](../apps/web/use-cases/library-and-grimoires.md#use_case_new_grimoire)

### Grimoire panel

The panel beside a grimoire's pages. It shows the [current timer](#current-timer) directly on Overview, Members and non-Essay Passage pages. On an essay's pages, the panel has **Essay**, **Notes** and **Timer** tabs, and keeps its last tab in this browser. While the timer runs on an essay's pages, a button above the tabs shows the time left and opens **Timer**. The panel starts closed. It docks on wide screens and opens as a drawer on phones. [Grimoire panel use case](../apps/web/use-cases/library-and-grimoires.md#use_case_grimoire_panel)

### Life

The grimoire every user has for the things they do every day. Each user has exactly one, made when they sign up or sign in without one, named Life, with a Tasks passage, an Ideas passage and a Prophecies passage. The user's own Life starts pinned in the Library, where they can unpin it like any other grimoire. Life stays Active. [Life use case](../apps/web/use-cases/library-and-grimoires.md#use_case_life)

### Pinned grimoire

A grimoire the user keeps as a card under **Pinned** in the Library. The pins, their arrangement and each card's **Shows** choices are personal to that user. The card previews spells from the chosen passages, defaulting to the grimoire's pinned passages. The row's pin in **All grimoires** adds or removes its card. [Pin grimoires use case](../apps/web/use-cases/library-and-grimoires.md#use_case_pin_grimoires)

### Grimoire status

A grimoire is **Active** or **Deleted**. **Delete** in Grimoire settings keeps the grimoire's contents and existing access. **Restore** on Overview returns it to Active. Pending describes an invitation. [Grimoire status use cases](../apps/web/use-cases/grimoire-status.md)

### Resting

An Active grimoire with nothing happening in it for 30 days. The Library marks it **Resting**. It stays Active. [Library use case](../apps/web/use-cases/library-and-grimoires.md#use_case_view_library)

### Grimoire owner

The account that started the grimoire. The owner can work in the grimoire and manage sharing. The owner always retains access, including when membership changes. [Grimoire member powers](../apps/web/use-cases/grimoire-members.md#use_case_grimoire_member_powers)

### Grimoire member

An account that has accepted an invitation to the grimoire. Members share the grimoire's passages with the owner. They can rename, delete or restore the grimoire, invite others and remove other members. A member's other grimoires keep their existing access rules. [Grimoire member access](../apps/web/use-cases/grimoire-members.md#use_case_grimoire_member_access)

### Private and shared grimoires

A **private** grimoire has only its owner. A **shared** grimoire has at least one grimoire member. A grimoire's overview says **Private** or **Shared**. Wherever grimoires are listed or chosen, a shared grimoire is marked **Shared**, or **Shared by** its owner's name for a member. [Grimoire member access](../apps/web/use-cases/grimoire-members.md#use_case_grimoire_member_access)

### Grimoire invitation

An offer sent to an email address to join a specific grimoire. A **pending invitee** can see their invitation in **Pending**. Accepting grants grimoire access and declining closes the invitation. An invitation to an address without an account sets aside an invited account for that address. [Grimoire invitation use cases](../apps/web/use-cases/grimoire-members.md)

### Grimoire open to a user

A grimoire the user owns or has joined as a grimoire member. Use **open to** for access and **Active** for grimoire status. A grimoire that is closed to the user behaves like a missing grimoire. [Private data use case](../apps/web/use-cases/accounts.md#use_case_private_data)

## Passages and spells

### Passage

A named place in a grimoire for spells, Zotero references or an essay. Every passage belongs to one grimoire, and its name is unique in that grimoire, ignoring case and surrounding spaces. A passage for spells has one kind. The choices are **Plain**, **Tasks**, **Notes**, **Tallies**, **Prophecies** and **Schedule**. A user can move any of these passages to another Active grimoire from its settings. Changing between these kinds, other than Schedule, converts every spell in the passage. A [Schedule passage](#schedule-passage) keeps its kind. The site refuses the change when a spell's text is too long for the new kind. A passage changed to Prophecies gives every spell today's grimoire day, and a passage changed from Prophecies drops their days. [Passage use cases](../apps/web/use-cases/passages.md)

A [Zotero Collection passage](#zotero-collection-passage) imports references from Zotero. An [Essay](ESSAY-GLOSSARY.md#essay) is another: an outline of sections and paragraphs that cites those references. The [Essay glossary](ESSAY-GLOSSARY.md) defines its terms.

### Spell

An entry in a passage. The passage kind determines what a spell can do. Use **task** in a Tasks passage, **prophecy** in a Prophecies passage, **activity** in a Schedule passage and **spell** as the general term. To **move** a spell is to place it in another passage within an Active grimoire open to the user. The source grimoire must also be open to them. It keeps its text and takes the new passage's kind, and the site refuses the move when the text is too long for that kind. To **split** a spell is to replace it with two or more spells in its place. The first keeps its identity, such as its task number. The others are new. [Passage kinds use case](../apps/web/use-cases/passages.md#use_case_passage_kinds) and [Split use case](../apps/web/use-cases/passages.md#use_case_split_spell)

### Task

A spell in a task passage: a piece of work the user has committed to. To **check off** a task is to mark it done. To **uncheck** it is to make it open again. A task number identifies a task within its grimoire and stays the same when the task moves to another task passage in the same grimoire. A task that moves to another grimoire gets the next task number there and keeps its repeat, checkmarks and streak. [Task use cases](../apps/web/use-cases/tasks.md)

### Quick note

A spell in a Notes passage: a thought of up to 1000 characters, on several lines if needed, that shows the date it was added. A plain spell or a task takes one line of up to 200 characters.

### Tally

A spell in a tally passage: a count of something done each day, such as words written, mantras recited or books read. A tally has a **day total** on each grimoire day, 0 until it changes. To **increment** a tally is to add an amount to today's day total. Its **total** is the sum of all its day totals. Amounts can be fractional or negative, and show decimal places only when they aren't 0. Changing a tally earns no experience. A tally takes one line of up to 200 characters. [Tally passage use case](../apps/web/use-cases/passages.md#use_case_tally_passages)

### Prophecy

A spell in a Prophecies passage: one line of up to 200 characters with a calendar day, such as a deadline or a birthday. A Prophecies passage shows its prophecies in day order, and prophecies on the same day in the order they were added. Each prophecy shows a calendar leaf with its month and day of the month, and says how far off it is, such as _Today_ or _in 3 days_. Days are grimoire days, so a prophecy becomes **past** when its day ends in the grimoire owner's time zone. A Prophecies passage folds its past prophecies under **Past**. Two prophecies are the same only when they have the same text and the same day. Adding a prophecy earns 1 experience, and changing its day earns none. [Events](#event) record experience. [Prophecies passage use case](../apps/web/use-cases/passages.md#use_case_prophecies_passages)

### Quick Add

The panel, open from any page, that adds a spell to a passage of an Active grimoire without opening the grimoire. The spell takes the passage's kind. Into a task passage, the task can be added checked off, as checking it off does. Into a Prophecies passage, a second step asks for the prophecy's day. [Quick Add use case](../apps/web/use-cases/passages.md#use_case_quick_add)

### Add dialog

The dialog that a pinned passage's Add opens on a grimoire's Overview, which adds one spell to that passage. It has the passage's text rules and refuses a text the passage already has. For a task passage, a cadence menu beside the field chooses whether the task is one-off or repeats daily, weekly or monthly. A Prophecies passage's Add opens the Add prophecy dialog instead, which also chooses the prophecy's day. A Schedule passage's Add opens the Add activity dialog, which also chooses the activity's hours, weekdays and linked task passages. Unlike Quick Add, it adds only to its own passage. [Open grimoire use case](../apps/web/use-cases/library-and-grimoires.md#use_case_open_grimoire)

### Pinned passage

A passage a grimoire shows in full under **Pinned** on its Overview, under the grimoire's name, in full-width rows or side-by-side pairs on a wide screen. Pins and their arrangement are shared by everyone in the grimoire. Under Pinned, **All passages** is a table of all the grimoire's passages, where each row's pin pins its passage at the end of Pinned or unpins it. **New passage**, under the table, opens a two-step dialog: the first step chooses the passage's kind, and the second names the passage or sets up a Zotero Collection passage. A grimoire's first passage starts pinned, and a passage made later starts unpinned. A pinned grimoire's card in the Library shows its pinned passages by default. [Pin passages use case](../apps/web/use-cases/library-and-grimoires.md#use_case_pin_passages)

### Passage page

The page for one of a grimoire's passages, open from its name on Overview, pinned or in All passages. Its **search box** narrows the passage to the spells that contain what the user types, and Enter adds that text as a new spell unless the passage already has it. In a Schedule passage, Enter opens the Add activity dialog with that text as the name. On a task passage, the search box has the same cadence menu as a task passage's Add dialog on Overview. The gear beside the passage's name shows its settings. A spell’s text opens its edit dialog. The action menu has **Edit task** in a Tasks passage, **Edit prophecy** in a Prophecies passage, **Edit activity** in a Schedule passage and **Edit spell** in other editable passages. [Grimoire passages use case](../apps/web/use-cases/passages.md#use_case_grimoire_passages)

## Zotero passages

See the [Zotero use cases](../apps/web/use-cases/zotero.md) for workflows.

### Zotero connection

Permission a user grants Drudgery's Downfall through [Zotero's OAuth authorization flow](https://www.zotero.org/support/dev/web_api/v3/oauth). The grimoire owner chooses **Connect Zotero** in the New passage dialog, after choosing Zotero Collection as the kind, and approves access in Zotero. Each Drudgery's Downfall account has at most one Zotero connection, and Drudgery's Downfall keeps its credentials on the server. The connection lets Drudgery's Downfall read collections, their references and the references' notes, and asks for permission to change the library, so that **Sync** can send notes and checkmarks.

### Zotero Collection passage

A passage linked to one collection from the connected Zotero account. The grimoire owner chooses the collection from their personal library when they set up the passage, and chooses **Create and sync** to import it. Each imported reference is a read-only spell displayed as a Modern Language Association (MLA) Works Cited entry. The passage's search box and its Filter menu narrow the references: the menu can hide checked references, show only the ones with notes, or show the unchecked ones and the ones with notes, for the person viewing the page alone. [Filter references use case](../apps/web/use-cases/zotero.md#use_case_filter_zotero_references) The references start in Works Cited order, and the grimoire owner and grimoire members can reorder them; everyone in the grimoire shares the order, which stays in Drudgery's Downfall. They can also [bury](#buried) references they are done with for now. The passage takes no new spells and stays out of Quick Add and moves. Zotero supplies the reference text and determines which references belong to the passage.

### Buried

The section under a Zotero Collection passage that holds the references someone in the grimoire has set aside with **Bury**, like a task passage's **Done**. A buried reference leaves the passage's count on the Passage page and Overview. It keeps its place in the passage's order, so **Unbury** puts it back there. Burials are shared with the grimoire and stay in Drudgery's Downfall: Zotero never sees them. [Bury a reference use case](../apps/web/use-cases/zotero.md#use_case_bury_zotero_reference)

### Zotero sync

An import or refresh that the grimoire owner starts. **Sync** on the Passage page imports additions, updates references, and removes entries that have left the collection. Until someone reorders the passage, it puts the references in Works Cited order; after that, it keeps their order and adds new references at the end. It also sends waiting notes to Zotero and reads the references' notes. For a checkable Zotero Collection passage, it also sends waiting checkmark changes to Zotero and reads which references have the checkmark tag. The Passage page shows the last successful sync time.

### Checkmark tag

The Zotero tag the grimoire owner specifies when they make a Zotero Collection passage **Checkable**. A synced reference is checked when it has that tag and unchecked when it lacks it. The grimoire owner and grimoire members can check or uncheck references. They share the resulting changes, which wait until the grimoire owner's next **Sync** sends them as tag additions or removals. The tag belongs to the Zotero item and follows it across collections. Checking a reference earns no task experience.

### Reference note

A Zotero child note on a reference in a Zotero Collection passage. The Passage page shows it beside its Works Cited entry, keyed by a small roman numeral. The grimoire owner and grimoire members can add notes and edit plain ones; each waits until the grimoire owner's next **Sync** sends it to Zotero. [Note a reference use case](../apps/web/use-cases/zotero.md#use_case_note_zotero_reference)

## Days and streaks

### Grimoire day

A day in a grimoire, from one midnight to the next in the grimoire owner's time zone. Everyone in the grimoire shares the owner's days. A grimoire's weeks start on Sunday and its months on the 1st, each at that midnight. Nothing runs at midnight: each read of a task works out whether it is still checked off in its current day, week or month. [Recurring task use case](../apps/web/use-cases/tasks.md#use_case_recurring_tasks)

### Time zone

The time zone whose midnight starts a new grimoire day in each grimoire the user owns. The user chooses it on sign-up, starting at the browser's own, and can change it in Settings. An account made before time zones has UTC. [Set time zone use case](../apps/web/use-cases/accounts.md#use_case_set_time_zone)

### Recurring task

A task that repeats daily, weekly or monthly. Its **cadence** is how often it repeats. When its next period starts (the next midnight, Sunday or 1st of the month) it reads as unchecked again if it is checked off, keeping its task number and place in its passage. A **one-off task** stays checked off. [Recurring task use case](../apps/web/use-cases/tasks.md#use_case_recurring_tasks)

### Streak

A run of consecutive periods of a recurring task's cadence (days, weeks or months) in each of which someone checked it off. A period without a check-off breaks the run. [Daily streak use case](../apps/web/use-cases/tasks.md#use_case_daily_streaks)

### Activity

A spell in a [Schedule passage](#schedule-passage) for a time of day that repeats every week, such as 8:00 PM to 10:00 PM on every weekday. It has a name, a start time, an end time later that day, selected weekdays and optional links to task passages. It has no dates. The user's time zone determines which activities are scheduled today and which is taking place now. The activity taking place now supplies the shared header color in the current theme. [Activity use cases](../apps/web/use-cases/activities.md)

### Schedule passage

A passage of activities in start-time order. Each activity stays whole in its Schedule passage. A Schedule passage keeps its kind. The header and Home read the Schedule passages in every Active grimoire open to the user. [Schedule activity use case](../apps/web/use-cases/activities.md#use_case_schedule_activity)

### Home

The signed-in landing page at the site's root, above the Library, the Timer and the [Badlands](#badlands) in the breadcrumbs. It links to those places, then shows the user's health and experience as two bars. During a solo Badlands [fight](#fight), its Fight card follows the bars. Then **Today’s activities** shows each activity scheduled for that weekday by start time, with its hours and checkboxes for the tasks in its linked task passages. **Daily Tasks**, **Weekly Tasks** and **Monthly Tasks** always show, each with the recurring tasks of its cadence in the Active grimoires open to them. Each grid covers the last seven periods of its cadence. The user can check off tasks in those periods, including before the task was added. Each can add a recurring task of its cadence to a chosen task passage. **Coming Up** follows with every prophecy of today or later in those grimoires, in day order, each with its grimoire's name. It can add a prophecy to a chosen Prophecies passage, asking for its day as Quick Add does. [Home streaks use case](../apps/web/use-cases/home.md#use_case_home_streaks), [Home prophecies use case](../apps/web/use-cases/home.md#use_case_home_prophecies), [Add a prophecy from Home use case](../apps/web/use-cases/home.md#use_case_home_add_prophecy)

## Accounts and personal progress

### Account

A user's identity and saved data, tied to their email address. Public sign-up creates the account when the user continues from their emailed link and supplies a name. An **invited account** is set aside when a grimoire invitation goes to an address without an account. Its user supplies a name when completing sign-up. [Account use cases](../apps/web/use-cases/accounts.md) and [invitation acceptance](../apps/web/use-cases/grimoire-members.md#use_case_join_grimoire_by_link)

### Session

The signed-in state established when a user continues from an emailed link. A session lasts 30 days, and the site keeps a record of each one, so it can end them. Signing out ends the current browser's session. Signing out everywhere ends the account's sessions across browsers and devices. [Account use cases](../apps/web/use-cases/accounts.md)

### Event

A tracked action that earns experience: adding a spell, checking off a task, [writing](ESSAY-GLOSSARY.md#writing-experience) a hundred words of an essay in a day, or [Slaying](#slaying). An event belongs to the user who performed it, including in a shared grimoire. Unchecking a task takes its check-off event back. [Experience use case](../apps/web/use-cases/experience.md#use_case_experience)

### Experience

The weighted sum of a user's events. Adding a spell earns 1 experience. Checking off a task earns 3. Each Writing event earns 1 experience. Slaying earns the monster's hit points in experience. Midnight's uncheck of a recurring task preserves experience.

### Circle

The user's level determined by experience. Progress starts at Circle 1, titled Initiate. The **experience ring** shows progress from the current circle's threshold toward the next one. [Experience use case](../apps/web/use-cases/experience.md#use_case_experience)

### Health

A user's standing from 0 to 100. It starts full. Damage in a fight lowers it. Recurring task check-offs can heal it. Healing at full health is lost. Reaching 0 takes the user out of their fight. A fight ends in defeat when no fighters remain and at least one was defeated. Each read replays health in order from what happened. Nothing runs at midnight. [Health use case](../apps/web/use-cases/health.md#use_case_health)

### Damage

What a [monster](#monster) costs the user when a recurring task's period ends unchecked during their fight. Each missed period costs the monster's attack power at the midnight that ends it in the grimoire owner's time zone. A fighter takes damage only for periods that end during their time in the fight. A check-off in that period, even when made late, takes back the damage while the fight's result can still change. [Health use case](../apps/web/use-cases/health.md#use_case_health)

### Healing

A recurring task check-off restores 3 health, up to 100, to the grimoire owner and members at the time of the check-off. Unchecking the task takes back the healing from everyone who received it and the experience from whoever checked it off. [Health use case](../apps/web/use-cases/health.md#use_case_health)

## Monsters and fights

### Badlands

The page where the user chooses a monster for a solo fight. It shows unlocked and locked cards in one grid, laid out like tarot cards on the page and drawn in the theme's paper and ink. An unlocked card's face shows the monster's badge, artwork and name. Choosing the card turns it over to its stat sheet, Bestiary count and Fight button. A locked card is chained and shows a question mark and its unlock circle. When the scope has no work that can hit a monster, the back of its card gives the reason. When the user can't fight, it says why and links to where they can change that. During a solo fight, it links to the Fight card on Home, and the fought monster's card shows a seal and its meter and offers Flee on its back. [Badlands fight use case](../apps/web/use-cases/fights.md#use_case_badlands_fight)

### Monster

A creature with a name, artwork and a stat sheet. The Skeleton unlocks at Circle 1. The Ghoul, Draugr, Revenant, Wraith and Lich unlock at five-circle intervals.

### Stat sheet

A monster's weakness, attacks and hit points.

### Damage kind

The work that can hit a monster. Recurring task check-offs, one-off check-offs and saved essay words each count separately.

### Immunity

A monster takes damage only from its weakness. It is immune to the other kinds of damage.

### Bite

The fixed health a monster takes at the fighter's midnight, regardless of their work that day.

### Word shortfall

How far a fighter's saved essay words in scope fall short of a monster's daily goal. The monster takes 1 health per 50 missing words, rounded up. Meeting the goal avoids the attack.

### Badge

A drawing that appears above the artwork on a Badlands monster card and in the corner of a monster's medallion or Fight card portrait.

### Fight

An encounter with one monster. Fights are solo Badlands fights. Starting a fight needs work in scope that can hit that monster. The stat sheet determines how the fighter and monster deal damage. The fight ends when the monster is slain, the user flees, or the user is defeated.

### Fight result

How the user's latest fight ended: **Slain**, **Defeated** or **Fled**. The Fight card shows it in the monster's place with a sentence about how it ended, the experience and health it changed and the next thing the user can do. Unchecking a task can change the result. [Slay a monster use case](../apps/web/use-cases/fights.md#use_case_slay_monster)

### Fighter

The user in a fight. They take damage, deal hits and earn its Slaying.

### Attack power

The amount of health a monster takes per missed recurring task or per bite.

### Hit points

How much damage a monster can take before it is slain. The Fight card and the active monster's Badlands card show the hit points left out of the monster's fixed total.

### Hit

Damage to a monster from the user's check-off or saved essay words in scope during their solo fight. Against the current monster roster, work that matches the monster's weakness deals 2 damage per check-off or per 100 words. Replay keeps fractional damage and takes back hits from unchecked tasks.

### Slaying

The event when a hit brings the monster to 0 hit points. In a solo fight, the user earns experience equal to the monster's total hit points and records one slaying in their Bestiary. [Slay a monster use case](../apps/web/use-cases/fights.md#use_case_slay_monster)

### Bestiary

The private Profile card that shows how many times the user has slain each monster. It shows when each monster was last slain and its [Mastery](#mastery) meter if the user has unlocked or slain it. Taking back a slaying removes it from the Bestiary. [Bestiary use case](../apps/web/use-cases/profile.md#use_case_bestiary)

### Mastery

Slaying one monster 10 times masters it. The [Bestiary](#bestiary) shows progress toward mastery in a meter for that monster. Further slayings still count toward the slaying total.

### Defeated

The result when damage brings the user to 0 health during a fight. The user leaves the fight and must heal before starting another. [Defeat use case](../apps/web/use-cases/fights.md#use_case_defeated)

### Flee

The action that takes the user out of their fight. Undo takes back Flee while the solo fight can still be restored. [Flee use case](../apps/web/use-cases/fights.md#use_case_flee)

## Timer

### Timer schedule

A repeating work and break cycle defined by a fixed start time and the two period lengths. A global timer link shares a fixed schedule and may fine-tune either length to a whole number of minutes. An account’s timer URL opens its current timer. [Timer use cases](../apps/web/use-cases/timer.md)

### Global timer

A shared schedule with a common fixed start at the Unix epoch. Signed-in users who choose **Join global timer** with the same work and break lengths join the same schedule at its current period. [Global timer use case](../apps/web/use-cases/timer.md#use_case_timer_join_global)

### Current timer

The one schedule a signed-in account follows across its devices. The account’s timer URL and its right-side panels show that schedule. The Timer destination opens the account’s URL for a personal timer or the global timer link for a global timer. Starting a timer or choosing **Join global timer** changes the current timer. [Current timer use case](../apps/web/use-cases/timer.md#use_case_current_timer)

### Stream URL

An account timer URL with a theme selected for a browser source. The account can make a Stream URL in Timer preferences. Visitors can watch the countdown without signing in, and the link follows the account when it changes schedules. [Stream URL use case](../apps/web/use-cases/timer.md#use_case_timer_stream_url)

## Sounds

### Sound effects

The soft fantasy sounds the site plays, from three CC BY 4.0 packs, which Credits names. **Timer sounds** play a low bell as each work period begins and a harp as each break begins. **Experience sounds** play a soft chime for experience gained, fuller for a bigger gain, and a slow swell for a new circle. Each kind has a switch that this browser keeps, in Settings and, for Timer sounds, in Timer preferences. Both start on. [Choose sounds use case](../apps/web/use-cases/appearance.md#use_case_choose_sounds)
