# Profile

## use_case_bestiary

- **Intent:** Look back on the monsters they have slain and see their progress toward mastery.
- **Prerequisites:** a signed-in user.
- **Steps:**
  - They open Profile.
  - They read the Bestiary after Events.
- **Outcome:** the private card shows the total slain and the six monsters in roster order. Each entry shows its attacks and hit points. A slain monster shows the date of its latest slaying and **Home** as the location. A monster they have yet to slay says **Not yet slain** and shows its unlock circle if they have not reached it.
- **Mastery:** Each unlocked or previously slain monster has a **Mastery** meter below its slaying details, starting at **0 of 10**. It advances by one per slaying. At 10 slayings it reads **★ Mastered** and stays at **10 of 10** as the slaying count increases.
- **Variations:**
  - Unchecking the hit that slew the monster takes back the slaying while the fight's result can still change. If the count drops below 10, the monster is no longer mastered.
  - Fled fights and defeats leave the meter unchanged.
  - With no slayings, the card explains how to start a fight from the Badlands.
  - On a phone, each monster's row stacks and fits the screen.
