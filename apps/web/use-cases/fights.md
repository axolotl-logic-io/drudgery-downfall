# Fights

The conventions for these cases are in [the index](README.md#conventions).

## use_case_badlands_fight

The user fights a monster while keeping up their tasks.

- **Prerequisites:** the user has health above 0, no fight in progress and work in scope that can hit the monster.
- **Steps:**
  - They choose **Badlands** from Home or the site panel.
  - They choose an unlocked monster's card to turn it over.
  - They choose **Fight** on the back of the card.
- **Outcome:** the Badlands fight starts immediately, the card turns face up and focus moves to **View fight on Home**. The card's face now carries a wax seal, **In a fight** and the monster's meter. The Fight card has the artwork and **Flee** button in a trading-card frame on the left. The monster's name, meter and stat sheet sit beside it. Like the player's health bar, the monster's meter has its label, bar and count on one row. The meter counts words for monsters that are weak only to saved essay words. The stat sheet lists the monster's weakness and attack. The fight covers the user's tasks and essays in Active grimoires open to them.
- **Variations:**
  - The monster grid starts with the cards, laid out like tarot cards directly on the page and drawn in the theme's paper, ink and rules. Each unlocked card's face shows the monster's badge, the monster's artwork in an arched window and its name. Choosing anywhere on the card turns it over, and choosing anywhere on the back except its button turns it face up again. Focus moves to the face that turns up. The back lists hit points first in the stat sheet, then any Slayings and the card's action. Locked cards are chained and padlocked and show question marks and their unlock circles. The foot of the page credits the art.
  - When the user prefers reduced motion, cards turn over without the flip animation, the hover lift or the seal's pulse.
  - The Badlands disables a monster's Fight button when its scope offers no work that hits it and says what to add below the button. At 0 health it links to recurring tasks on Home below the grid.
  - During a fight, the fought monster's card shows its seal and meter, and its back offers **Flee**. The other cards' backs say to finish that fight first.
  - A one-off task checked off before the fight can hit if the user unchecks it and checks it off again during the fight.
  - When the user is already fighting, a notice above the grid shows the current monster's portrait, tells them to finish their fight before choosing another and links to their Fight card on Home.
- **Next:**
  - `use_case_slay_monster`: wear down the monster's hit points.

## Monster roster

The Badlands uses the standard 5:7 trading-card proportions. Each unlocked monster's card shows its artwork above its name, and its back has a stat sheet for **Hit points**, **Weak against** and **Attack**. The attack has the same description as on the Fight card. Work that matches the monster’s weakness deals 2 damage per check-off or per 100 saved essay words. The monster is immune to other work. Each recurring check-off restores 3 health, up to 100, to the grimoire owner and members, in or out of combat.

| Circle | Monster | Weak against | Hit points | Attack |
| --- | --- | --- | --- | --- |
| 1 | Skeleton | Any check-off | 6 | Deals 7 damage at midnight |
| 6 | Ghoul | Recurring task check-offs | 9 | Deals 4 damage per missed recurring task |
| 11 | Draugr | Essay words | 15 | Deals 1 damage per 50 words below the daily goal of 350 (round up) |
| 16 | Revenant | Any check-off | 24 | Deals 14 damage at midnight |
| 21 | Wraith | Recurring task check-offs | 30 | Deals 7 damage per missed recurring task |
| 26 | Lich | Essay words | 45 | Deals 1 damage per 50 words below the daily goal of 700 (round up) |

## use_case_slay_monster

The user slays a monster by dealing enough damage with work in scope.

- **Prerequisites:** `use_case_badlands_fight`.
- **Steps:**
  - They deal enough damage with check-offs or saved essay words to reach the monster's hit points.
  - They check the Fight card on Home.
- **Outcome:** the fight ends at the last hit. The user earns the monster's total hit points in experience and keeps their current health, including any healing from the last check-off. The Fight card shows the fight result in the monster's place: **Slain**, the experience earned and any health lost during the fight, with **Fight a monster** to start another. The Badlands offers another fight if they can start one.
- **Variations:**
  - Unchecking the last hit while the fight’s result can still change reopens it and takes back the Slaying and its experience, unless later hits still suffice. Unchecking a recurring task also takes back its healing for everyone who received it.
  - Starting another solo fight closes the previous slot.
  - Every solo fight result uses the same layout on the Fight card: **Slain**, **Defeated** or **Fled**, a sentence about how it ended and its effects on the user.
- **Next:** [`use_case_bestiary`](profile.md#use_case_bestiary) to see how many of each monster they have slain.

## use_case_defeated

The user sees that a monster defeated them and learns how to recover.

- **Prerequisites:** `use_case_badlands_fight`.
- **Steps:**
  - A midnight attack brings their health to 0.
  - They open the Badlands and see how to heal.
- **Outcome:** the fight ends at the attack. The Fight card shows the result as **Defeated** with the health lost. The Fight card and the Badlands tell them to check off recurring tasks to heal and link to the streaks on Home. A recurring task check-off in a grimoire open to them can heal them even after defeat. They can start another fight once their health is above 0 and they have work in scope that can hit the monster.

## use_case_flee

The user leaves their fight.

- **Prerequisites:** `use_case_badlands_fight`.
- **Steps:**
  - They choose **Flee** on the Fight card on Home.
  - They choose **Undo** if they want to return to the fight.
- **Outcome:** Flee ends the fight immediately and damage stops. The Fight card shows the result as **Fled** with any health lost. The notification bar shows the flee message with **Undo**. Both clear when the card shows a different fight. Undo takes back Flee and the fight replays with the periods that ended since then. The undo confirmation clears when the user leaves the page.
- **Variations:**
  - The back of the fought monster's card in the Badlands also offers **Flee**, with the same message and **Undo**. Focus stays on the card, and its **Fight** button becomes available.

## use_case_word_fight

The user saves essay words to fight a monster.

- **Prerequisites:** an essay in scope and a monster weak against essay words.
- **Steps:** start the fight in the Badlands, save words in the essay and check the Fight card on Home.
- **Outcome:** each save that raises the essay's highest total for the grimoire day counts toward the writer's daily goal. Words saved during the fight hit Draugr and Lich at 2 damage per 100 words. The Fight card shows progress toward the goal and the attack due at midnight. Writing more than the goal can still hit the monster.
